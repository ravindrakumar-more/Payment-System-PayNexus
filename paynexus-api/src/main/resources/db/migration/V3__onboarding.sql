-- onboarding module (card / UPI requests and approved instruments)
create table payment_method_requests
(
    id               varchar(40) primary key,
    user_id          varchar(40)    not null,
    user_name        varchar(80)    not null,
    user_email       varchar(120)   not null,
    type             varchar(20)    not null,
    card_holder_name varchar(80),
    card_number_enc  varchar(200),   -- AES-GCM encrypted PAN; CVV is never stored
    card_last4       varchar(4),
    card_brand       varchar(20),
    expiry_month     varchar(2),
    expiry_year      varchar(4),
    upi_id           varchar(80),
    bank_name        varchar(80),
    daily_limit      numeric(19, 2) not null,
    status           varchar(10)    not null,
    admin_note       varchar(500),
    auto_approved    boolean        not null default false,
    requested_at     timestamptz    not null,
    decided_at       timestamptz,
    decided_by       varchar(80),
    version          bigint         not null default 0
);
create index pmr_user_idx on payment_method_requests (user_id, requested_at desc);
create index pmr_status_idx on payment_method_requests (status, requested_at);

create table payment_instruments
(
    id            varchar(40) primary key,
    request_id    varchar(40)    not null unique references payment_method_requests (id),
    user_id       varchar(40)    not null,
    type          varchar(20)    not null,
    display_label varchar(80)    not null,
    bank_name     varchar(80),
    daily_limit   numeric(19, 2) not null,
    status        varchar(10)    not null,
    approved_at   timestamptz    not null
);
create index pi_user_idx on payment_instruments (user_id, status);
