-- identity module
create table users
(
    id                      varchar(40) primary key,
    full_name               varchar(80)  not null,
    email                   varchar(120) not null unique,
    phone                   varchar(20)  not null,
    password_hash           varchar(200) not null,
    role                    varchar(10)  not null,
    email_verified          boolean      not null default false,
    active                  boolean      not null default true,
    verification_token_hash varchar(64),
    verification_expires_at timestamptz,
    created_at              timestamptz  not null,
    updated_at              timestamptz  not null,
    version                 bigint       not null default 0
);
create index users_verification_token_idx on users (verification_token_hash);
create index users_role_idx on users (role);
