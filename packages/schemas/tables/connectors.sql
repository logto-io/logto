/* init_order = 1 */

create table connectors (
  tenant_id varchar(64) not null 
    references tenants (id) on update cascade on delete cascade,
  id varchar(128) not null,
  sync_profile boolean not null default FALSE,
  /** Whether the token storage is enabled for this connector. Only applied for OAuth2/OIDC social connectors. */
  enable_token_storage boolean not null default FALSE,
  /** Whether to skip Logto MFA when signing in with this social connector. */
  skip_mfa boolean not null default FALSE,
  connector_id varchar(128) not null,
  config jsonb /* @use JsonObject */ /* @sensitive credential */ not null default '{}'::jsonb,
  metadata jsonb /* @use ConfigurableConnectorMetadata */ not null default '{}'::jsonb,
  created_at timestamptz not null default(now()),
  primary key (id)
);

create index connectors__id
  on connectors (tenant_id, id);
