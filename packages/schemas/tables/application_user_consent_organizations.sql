/* init_order = 3 */

/** The relations between applications, users and organizations. A relation means that a user has consented to an application to access data in an organization. */
create table application_user_consent_organizations (
  tenant_id varchar(64) not null
    references tenants (id) on update cascade on delete cascade,
  application_id varchar(64) not null
    references applications (id) on update cascade on delete cascade,
  organization_id varchar(64) not null,
  user_id varchar(128) not null,
  /** Consented API resource scope names grouped by resource indicator, or null if not recorded yet. */
  resource_scopes jsonb /* @use ConsentedResourceScopes */,
  /** Consented organization scope names, or null if not recorded yet. */
  organization_scopes jsonb /* @use ConsentedOrganizationScopes */,
  primary key (tenant_id, application_id, organization_id, user_id),
  /** User's consent to an application should be synchronized with the user's membership in the organization. */
  foreign key (tenant_id, organization_id, user_id)
    references organization_user_relations (tenant_id, organization_id, user_id)
    on update cascade on delete cascade,
  constraint application_user_consent_organizations__scopes_null_parity
    check ((resource_scopes is null) = (organization_scopes is null))
);

create index application_user_consent_organizations__user_id
  on application_user_consent_organizations (tenant_id, user_id);
