package com.paynexus.wallet.internal;

import java.time.Clock;
import java.time.Instant;
import java.util.List;

import com.paynexus.identity.UserAccounts;
import com.paynexus.identity.UserView;
import com.paynexus.shared.Ids;
import com.paynexus.shared.error.ApiException;
import com.paynexus.wallet.FundRequestCreated;
import com.paynexus.wallet.FundRequestRejected;
import com.paynexus.wallet.LedgerReason;
import org.springframework.context.ApplicationEventPublisher;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
@Transactional
class FundRequestService {

    static final String SYSTEM_DECIDER = "System (auto-approval)";

    private final FundRequestRepository requests;
    private final WalletService wallets;
    private final UserAccounts users;
    private final WalletProperties properties;
    private final ApplicationEventPublisher events;
    private final Clock clock;

    FundRequestService(FundRequestRepository requests, WalletService wallets, UserAccounts users,
                       WalletProperties properties, ApplicationEventPublisher events, Clock clock) {
        this.requests = requests;
        this.wallets = wallets;
        this.users = users;
        this.properties = properties;
        this.events = events;
        this.clock = clock;
    }

    WalletDtos.FundRequestView create(String userId, WalletDtos.CreateFundRequest in) {
        var settings = properties.fundRequest();
        if (!wallets.isActivated(userId)) {
            throw ApiException.unprocessable("wallet_not_activated",
                    "Your wallet is activated when your first payment method is approved.");
        }
        if (in.amount().compareTo(settings.minAmount()) < 0 || in.amount().compareTo(settings.maxAmount()) > 0) {
            throw ApiException.badRequest("invalid_amount",
                    "Amount must be between ₹" + settings.minAmount() + " and ₹" + settings.maxAmount() + ".");
        }
        if (requests.existsByUserIdAndStatus(userId, FundRequest.Status.PENDING)) {
            throw ApiException.conflict("duplicate_pending_request", "You already have a pending fund request.");
        }
        UserView user = users.require(userId);
        Instant now = clock.instant();
        Instant autoAt = settings.autoApproveEnabled() ? now.plus(settings.autoApproveAfter()) : null;
        FundRequest request = requests.save(new FundRequest(Ids.newId("fnd"), userId, user.fullName(), user.email(),
                in.amount(), in.reason().trim(), now, autoAt));
        events.publishEvent(new FundRequestCreated(request.getId(), userId, user.fullName(), user.email(),
                request.getAmount(), in.reason().trim(), autoAt));
        return request.toView();
    }

    @Transactional(readOnly = true)
    List<WalletDtos.FundRequestView> forUser(String userId) {
        return requests.findByUserIdOrderByRequestedAtDesc(userId).stream().map(FundRequest::toView).toList();
    }

    @Transactional(readOnly = true)
    List<WalletDtos.FundRequestView> all(FundRequest.Status status) {
        var list = status == null ? requests.findAllByOrderByRequestedAtDesc()
                : requests.findByStatusOrderByRequestedAtDesc(status);
        return list.stream().map(FundRequest::toView).toList();
    }

    WalletDtos.FundRequestView decide(String id, FundRequest.Status decision, String note, String decidedBy,
                                      boolean auto) {
        FundRequest request = requests.findById(id)
                .orElseThrow(() -> ApiException.notFound("fund_request_not_found", "Fund request not found."));
        if (request.getStatus() != FundRequest.Status.PENDING) {
            throw ApiException.conflict("request_not_pending", "This fund request has already been decided.");
        }
        String trimmed = note == null || note.isBlank() ? null : note.trim();
        Instant now = clock.instant();
        switch (decision) {
            case APPROVED -> {
                request.decide(FundRequest.Status.APPROVED, trimmed, decidedBy, auto, now);
                wallets.credit(request.getUserId(), request.getAmount(), LedgerReason.FUND_REQUEST, request.getId(),
                        auto ? "Fund request auto-approved" : "Fund request approved by " + decidedBy);
            }
            case REJECTED -> {
                if (trimmed == null || trimmed.length() < 5) {
                    throw ApiException.unprocessable("note_required",
                            "A rejection reason (min 5 characters) is required.");
                }
                request.decide(FundRequest.Status.REJECTED, trimmed, decidedBy, false, now);
                events.publishEvent(new FundRequestRejected(request.getId(), request.getUserId(),
                        request.getAmount(), trimmed));
            }
            default -> throw ApiException.badRequest("invalid_decision", "Decision must be APPROVED or REJECTED.");
        }
        return request.toView();
    }

    @Transactional(readOnly = true)
    List<String> dueForAutoApproval() {
        return requests.findByStatusAndAutoApproveAtLessThanEqual(FundRequest.Status.PENDING, clock.instant())
                .stream().map(FundRequest::getId).toList();
    }
}
