/* init_order = 2 */

/** A user marked for retention in a Development tenant. Cloud skips this user during cleanup only while the tenant is linked to a paid tenant. */
create table dev_retained_users (
  tenant_id varchar(64) not null
    references tenants (id) on update cascade on delete cascade,
  user_id varchar(128) not null,
  created_at timestamptz not null default now(),
  primary key (tenant_id, user_id),
  foreign key (tenant_id, user_id)
    references users (tenant_id, id) on update cascade on delete cascade
);
