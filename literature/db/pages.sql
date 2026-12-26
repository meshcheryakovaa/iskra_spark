-- Short-lived, hashed handoff codes and browser sessions for the Pages client.
create table iskra.pages_access (
 digest text primary key check(length(digest)=64),
 challenge text check(length(challenge)=64),
 expires_at timestamptz not null
);
alter table iskra.pages_access enable row level security;
revoke all on iskra.pages_access from public,anon,authenticated,service_role;
create index iskra_access_expiry on iskra.pages_access(expires_at);
