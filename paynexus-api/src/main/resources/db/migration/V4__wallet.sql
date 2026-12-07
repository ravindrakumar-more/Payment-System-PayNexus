-- wallet module
create table wallets
(
    id                     varchar(40) primary key,
    user_id                varchar(40)    not null unique,
    balance                numeric(19, 2) not null check (balance >= 0),
    initial_credit_granted boolean        not null default false,
    created_at             timestamptz    not null,
    updated_at             timestamptz    not null,
    version                bigint         not null default 0
);

create table wallet_ledger
(
    id            varchar(40) primary key,
    wallet_id     varchar(40)    not null references wallets (id),
    user_id       varchar(40)    not null,
    type          varchar(10)    not null,
    amount        numeric(19, 2) not null check (amount > 0),
    balance_after numeric(19, 2) not null,
    reason        varchar(20)    not null,
    reference     varchar(40),
    description   varchar(200),
    created_at    timestamptz    not null
);
create index wallet_ledger_user_idx on wallet_ledger (user_id, created_at desc);

create table fund_requests
(
    id              varchar(40) primary key,
    user_id         varchar(40)    not null,
    user_name       varchar(80)    not null,
    user_email      varchar(120)   not null,
    amount          numeric(19, 2) not null check (amount > 0),
    reason          varchar(300)   not null,
    status          varchar(10)    not null,
    auto_approved   boolean        not null default false,
    admin_note      varchar(500),
    requested_at    timestamptz    not null,
    auto_approve_at timestamptz,
    decided_at      timestamptz,
    decided_by      varchar(80),
    version         bigint         not null default 0
);
create index fund_requests_user_idx on fund_requests (user_id, requested_at desc);
create index fund_requests_auto_idx on fund_requests (status, auto_approve_at);
