package com.paynexus.gateway.internal;

import java.time.Clock;
import java.time.Instant;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;

import com.paynexus.shared.Ids;
import com.paynexus.shared.crypto.Hashing;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.data.domain.PageRequest;
import org.springframework.http.MediaType;
import org.springframework.http.client.SimpleClientHttpRequestFactory;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.client.RestClient;
import org.springframework.web.client.RestClientResponseException;
import tools.jackson.databind.json.JsonMapper;

/**
 * Webhooks via a transactional outbox: {@link #enqueue} writes a row in the same transaction as the payment,
 * {@link #dispatch} delivers due rows with {@code X-PayNexus-Signature: t=..,v1=..} and exponential backoff.
 */
@Service
class WebhookService {

    private static final Logger log = LoggerFactory.getLogger(WebhookService.class);

    private final WebhookDeliveryRepository deliveries;
    private final MerchantService merchants;
    private final GatewayProperties properties;
    private final JsonMapper json;
    private final Clock clock;
    private final RestClient http;

    WebhookService(WebhookDeliveryRepository deliveries, MerchantService merchants, GatewayProperties properties,
                   JsonMapper json, Clock clock, RestClient.Builder builder) {
        this.deliveries = deliveries;
        this.merchants = merchants;
        this.properties = properties;
        this.json = json;
        this.clock = clock;
        SimpleClientHttpRequestFactory factory = new SimpleClientHttpRequestFactory();
        factory.setConnectTimeout(properties.webhooks().timeout());
        factory.setReadTimeout(properties.webhooks().timeout());
        this.http = builder.requestFactory(factory).build();
    }

    record DeliveryView(String id, String event, String url, String status, int attempts, Integer lastStatusCode,
                        String lastError, Instant createdAt, Instant deliveredAt, Instant nextAttemptAt) {
    }

    /** Must be called inside the business transaction (outbox). No-op when the merchant has no webhook URL. */
    @Transactional
    void enqueue(Merchant merchant, String event, Map<String, Object> data) {
        if (merchant.getWebhookUrl() == null) {
            return;
        }
        Instant now = clock.instant();
        String id = Ids.newId("evt");
        Map<String, Object> body = new LinkedHashMap<>();
        body.put("id", id);
        body.put("event", event);
        body.put("createdAt", now.toString());
        body.put("data", data);
        deliveries.save(new WebhookDelivery(id, merchant.getId(), event, merchant.getWebhookUrl(),
                json.writeValueAsString(body), now));
    }

    @Transactional(readOnly = true)
    List<DeliveryView> recent(String merchantId) {
        return deliveries.findTop50ByMerchantIdOrderByCreatedAtDesc(merchantId).stream()
                .map(WebhookDelivery::toView).toList();
    }

    @Scheduled(fixedDelayString = "${paynexus.gateway.webhooks.poll-interval:15s}", initialDelay = 15_000)
    @Transactional
    public void dispatch() {
        Instant now = clock.instant();
        for (WebhookDelivery delivery : deliveries.due(now, PageRequest.of(0, 25))) {
            deliver(delivery, now);
        }
    }

    private void deliver(WebhookDelivery delivery, Instant now) {
        var webhooks = properties.webhooks();
        Instant retryAt = now.plus(webhooks.initialBackoff().multipliedBy(1L << Math.min(delivery.getAttempts(), 10)));
        try {
            Merchant merchant = merchants.require(delivery.getMerchantId());
            String secret = merchants.webhookSecret(merchant);
            if (secret == null) {
                delivery.failed(null, "Merchant has no webhook secret (generate API keys)", webhooks.maxAttempts(),
                        retryAt);
                return;
            }
            long timestamp = now.getEpochSecond();
            String signature = "t=" + timestamp + ",v1="
                    + Hashing.hmacSha256Hex(secret, timestamp + "." + delivery.getPayload());
            var response = http.post().uri(delivery.getUrl())
                    .contentType(MediaType.APPLICATION_JSON)
                    .header("X-PayNexus-Event", delivery.getEvent())
                    .header("X-PayNexus-Delivery", delivery.getId())
                    .header("X-PayNexus-Signature", signature)
                    .body(delivery.getPayload())
                    .retrieve()
                    .toBodilessEntity();
            delivery.delivered(response.getStatusCode().value(), now);
        } catch (RestClientResponseException e) {
            delivery.failed(e.getStatusCode().value(), e.getStatusText(), webhooks.maxAttempts(), retryAt);
            log.info("Webhook {} to {} failed with HTTP {}", delivery.getId(), delivery.getUrl(), e.getStatusCode());
        } catch (RuntimeException e) {
            delivery.failed(null, e.getMessage(), webhooks.maxAttempts(), retryAt);
            log.info("Webhook {} to {} failed: {}", delivery.getId(), delivery.getUrl(), e.getMessage());
        }
    }
}
