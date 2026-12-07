-- admin management module
create table admin_invites
(
    id                 varchar(40) primary key,
    email              varchar(120) not null,
    token_hash         varchar(64)  not null unique,
    invited_by_user_id varchar(40)  not null,
    invited_by_name    varchar(80)  not null,
    status             varchar(10)  not null,
    created_at         timestamptz  not null,
    expires_at         timestamptz  not null,
    accepted_at        timestamptz,
    accepted_user_id   varchar(40)
);
create index admin_invites_email_idx on admin_invites (email, status);
