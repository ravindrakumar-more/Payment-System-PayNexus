-- gateway module
create table merchants
(
    id                 varchar(40) primary key,
    owner_user_id      varchar(40)  not null,
    owner_name         varchar(80)  not null,
    owner_email        varchar(120) not null,
    name               varchar(80)  not null,
    website            varchar(300) not null,
    callback_url       varchar(500) not null,
    webhook_url        varchar(500),
    status             varchar(10)  not null,
    api_key            varchar(64) unique,
    api_secret_hash    varchar(64),
    webhook_secret_enc varchar(200),
    keys_generated_at  timestamptz,
    admin_note         varchar(500),
    created_at         timestamptz  not null,
    decided_at         timestamptz,
    version            bigint       not null default 0
);
create index merchants_owner_idx on merchants (owner_user_id);

create table checkout_sessions
(
    id              varchar(40) primary key,
    merchant_id     varchar(40)    not null references merchants (id),
    order_id        varchar(64)    not null,
    amount          numeric(19, 2) not null check (amount > 0),
    currency        varchar(3)     not null,
    description     varchar(200)   not null,
    customer_email  varchar(120),
    callback_url    varchar(500)   not null,
    metadata_json   text,
    status          varchar(10)    not null,
    payment_id      varchar(40),
    idempotency_key varchar(100),
    expires_at      timestamptz    not null,
    created_at      timestamptz    not null,
    completed_at    timestamptz,
    version         bigint         not null default 0,
    constraint checkout_sessions_order_uk unique (merchant_id, order_id),
    constraint checkout_sessions_idem_uk unique (merchant_id, idempotency_key)
);

create table payments
(
    id               varchar(40) primary key,
    session_id       varchar(40)    not null references checkout_sessions (id),
    merchant_id      varchar(40)    not null,
    merchant_name    varchar(80)    not null,
    user_id          varchar(40)    not null,
    order_id         varchar(64)    not null,
    description      varchar(200)   not null,
    amount           numeric(19, 2) not null,
    refunded_amount  numeric(19, 2) not null default 0,
    currency         varchar(3)     not null,
    instrument_id    varchar(40)    not null,
    instrument_label varchar(80)    not null,
    type             varchar(20)    not null,
    status           varchar(20)    not null,
    failure_reason   varchar(200),
    created_at       timestamptz    not null,
    updated_at       timestamptz    not null,
    version          bigint         not null default 0
);
create index payments_user_idx on payments (user_id, created_at desc);
create index payments_merchant_order_idx on payments (merchant_id, order_id);
create index payments_instrument_idx on payments (instrument_id, created_at);
create index payments_session_idx on payments (session_id);

create table refunds
(
    id              varchar(40) primary key,
    payment_id      varchar(40)    not null references payments (id),
    merchant_id     varchar(40)    not null,
    amount          numeric(19, 2) not null check (amount > 0),
    reason          varchar(200)   not null,
    status          varchar(20)    not null,
    idempotency_key varchar(100),
    created_at      timestamptz    not null,
    constraint refunds_idem_uk unique (payment_id, idempotency_key)
);

create table webhook_deliveries
(
    id               varchar(40) primary key,
    merchant_id      varchar(40)  not null,
    event            varchar(40)  not null,
    url              varchar(500) not null,
    payload          text         not null,
    status           varchar(10)  not null,
    attempts         int          not null default 0,
    next_attempt_at  timestamptz  not null,
    last_status_code int,
    last_error       varchar(500),
    created_at       timestamptz  not null,
    delivered_at     timestamptz
);
create index webhook_deliveries_due_idx on webhook_deliveries (status, next_attempt_at);
create index webhook_deliveries_merchant_idx on webhook_deliveries (merchant_id, created_at desc);
