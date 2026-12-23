/* init_order = 2 */

/** User-level API permissions approved for a registered third-party application across sessions. */
create table application_user_consent_users (
  tenant_id varchar(64) not null
    references tenants (id) on update cascade on delete cascade,
  application_id varchar(64) not null
    references applications (id) on update cascade on delete cascade,
  user_id varchar(128) not null,
  /** Scope names by resource indicator. An empty object records consent without user-level API permissions. */
  resource_scopes jsonb /* @use ConsentedResourceScopes */ not null,
  /** First consent, on the same clock as Grant.iat. Later approvals keep this timestamp. */
  created_at timestamptz not null,
  primary key (tenant_id, application_id, user_id),
  foreign key (tenant_id, user_id)
    references users (tenant_id, id) on update cascade on delete cascade
);

create index application_user_consent_users__application_id
  on application_user_consent_users (application_id);

create index application_user_consent_users__user_id
  on application_user_consent_users (tenant_id, user_id);
