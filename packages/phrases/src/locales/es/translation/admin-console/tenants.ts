const tenants = {
  title: 'Configuraciones',
  description: 'Administre eficientemente la configuración del inquilino y personalice su dominio.',
  oss_description:
    'Cambie la configuración de su cuenta y administre su información personal aquí para garantizar la seguridad de su cuenta.',
  tabs: {
    settings: 'Configuraciones',
    members: 'Miembros',
    domains: 'Dominios',
    oidc_configs: 'Configuraciones de OIDC',
    subscription: 'Plan y facturación',
    billing_history: 'Historial de facturación',
    license: 'Licencia',
  },
  messaging: {
    title: 'Créditos de mensajería',
    sms_today: 'SMS de hoy',
    last_top_up: 'Última recarga',
    edit_limit: 'Editar límite',
    ready: 'Listo',
    paused: 'Envío de SMS en pausa. Tu límite diario es de $0.',
    limit_reached: 'Se alcanzó el límite diario de SMS.',
    limit_too_low:
      'Su límite diario no cubre un SMS de {{price}}. Establézcalo en al menos {{minimum}}.',
    reset: 'Se restablece a las {{time}}',
    available_today: '{{amount}} disponibles hoy',
    balance_only: 'Solo puedes gastar tu saldo disponible.',
    balance: 'Saldo de la cartera',
    balance_description:
      'Créditos de prepago para el servicio de SMS integrado. Los créditos pagados no caducan.',
    top_up: 'Recargar',
    amount: 'Créditos a añadir (USD)',
    checkout: 'Continuar al pago',
    amount_error: 'Introduce un importe entre {{min}} y {{max}}, con hasta dos decimales.',
    checkout_pending:
      'Es posible que el pago siga procesándose. Tu saldo se actualizará cuando se confirme el pago.',
    spend_limits: 'Límites de gasto diarios',
    spend_limits_description:
      'Cada límite se restablece a medianoche UTC y solo detiene su propio canal.',
    sms_limit: 'Límite diario de SMS (USD)',
    email_limit: 'Límite diario de excedentes de correo electrónico (USD)',
    unlimited: 'Sin límite',
    spent_today: 'Gastado hoy: {{amount}}',
    limit_error: 'Introduce un importe no negativo con hasta dos decimales.',
    countries: 'Países permitidos para SMS',
    countries_description:
      'Solo puedes enviar SMS a los países seleccionados. Por cada SMS aceptado para su envío, pagas la tarifa de Twilio Verify y el coste de entrega del operador sin recargo. Si un código no se verifica, se reembolsa la tarifa de Twilio Verify. El coste de entrega del operador no es reembolsable.',
    country: 'País o región',
    rate: 'Tarifa (USD)',
    unsupported: 'No compatible',
    view_pricing: 'Ver países admitidos y precios',
    pricing: 'Cobertura y precios de SMS',
    pricing_description:
      'Pro y Enterprise permiten enviar SMS. Por cada SMS aceptado para su envío, pagas la tarifa de Twilio Verify y el coste de entrega del operador sin recargo. Si un código no se verifica, se reembolsa la tarifa de Twilio Verify. Activa los destinos tras la configuración.',
    minimum_top_up: 'Recarga mínima: {{minimum}}.',
    search_countries: 'Buscar por país, región o prefijo telefónico',
    enabled_count: 'Habilitados: {{total}}',
    enabled_count_unsaved: 'Habilitados: {{total}} (sin guardar)',
    no_matching_country: 'No hay países ni regiones que coincidan',
    no_longer_supported:
      '{{country}} ya no está disponible. Elimina este destino antes de guardar.',
    no_countries: 'Habilita al menos un país antes de enviar SMS.',
    empty_balance: 'Tu cartera está vacía. Recarga para enviar SMS.',
    low_balance:
      'Tu saldo es inferior a $5. Recarga para evitar interrupciones en el envío de SMS.',
    manage: 'Gestionar mensajería',
    history: 'Historial de recargas',
    credited: 'Créditos añadidos',
    invoice: 'Ver factura',
    logs: 'Registros de entrega',
    cost: 'Coste (USD)',
    error: 'Error',
    upsell_title: 'Logto SMS Service',
    upsell_description:
      'Envía SMS de verificación sin configurar un proveedor. Disponible en Pro y Enterprise con créditos de prepago.',
  },
  license: {
    purchase_title: 'PLANES AUTOALOJADOS',
    purchase_description:
      'Los planes Pro y Empresa autoalojados desbloquean funciones de pago en tu propia instancia, como ocultar la marca de Logto, usar tu propia interfaz, colaboración en la consola y aplicaciones SAML ilimitadas. Compra un plan para obtener tu clave de licencia.',
    buy_license_button: 'Comprar una licencia',
    install_title: 'INSTALAR LICENCIA',
    install_description: 'Pega la clave de licencia que recibiste al comprar un plan autoalojado.',
    install_button: 'Instalar licencia',
    key_field: 'Clave de licencia',
    key_field_cloud_description:
      'La clave se verifica en tu instancia y se envía a Logto cuando se actualiza la licencia. Obtén una clave nueva en Logto Cloud si la que tienes ha caducado.',
    key_placeholder: 'Pega aquí tu clave de licencia',
    installed_toast: 'Licencia instalada correctamente.',
    details_title: 'LICENCIA',
    details_description: 'La licencia instalada en esta instancia y lo que concede.',
    plan_field: 'Plan',
    environment_field: 'Entorno',
    environment_production: 'Producción',
    environment_non_production: 'No producción',
    expires_at_field: 'Caduca el',
    installed_at_field: 'Instalada el',
    last_refreshed_at_field: 'Última actualización',
    grace_ends_at_field: 'El periodo de gracia termina el',
    refresh_expired_description:
      'La clave de licencia caducó el {{expiresAt}}. Las funciones con licencia seguirán disponibles hasta {{graceEndsAt}} mientras Logto intenta actualizarla.',
    refresh_refused_description:
      'Se rechazó la actualización porque la licencia está {{reason}}. Las funciones con licencia seguirán disponibles hasta {{graceEndsAt}}.',
    refusal_reason_canceled: 'cancelada',
    refusal_reason_unpaid: 'impagada',
    refusal_reason_expired: 'caducada',
    refusal_reason_revoked: 'revocada',
    refusal_reason_unknown: 'no disponible',
    grace_expired_cloud_description:
      'El periodo de gracia de la licencia terminó el {{graceEndsAt}}. Esta implementación volvió a los valores predeterminados de OSS. Obtén una clave de licencia nueva en Logto Cloud e instálala de nuevo.',
    get_fresh_key_button: 'Obtener una clave nueva',
    replace_button: 'Reemplazar licencia',
    usage_banner_description: 'Este despliegue supera los límites de uso de su plan autoalojado:',
    usage_banner_metric: '{{metric}}: {{value}} (límite {{limit}})',
    usage_banner_action:
      'Contacta con nosotros en un plazo de 30 días para actualizar tu plan o reducir tu uso.',
    usage_metric_mau: 'Usuarios activos mensuales',
    usage_metric_access_tokens: 'Tokens de acceso mensuales',
    usage_metric_production_deployments: 'Despliegues de producción',
    build_integrity_field: 'Compilación',
    build_integrity_official: 'Oficial',
    build_integrity_unofficial: 'No oficial',
    build_integrity_modified: 'Modificada',
    build_integrity_unofficial_description:
      'Este despliegue no ejecuta una compilación oficial de Logto. Es posible que el soporte de Logto no pueda ayudar con problemas causados por código modificado. No está permitido alterar la verificación de licencias según los Términos de Suscripción Autoalojada.',
    build_integrity_modified_description:
      'Algunos archivos de esta compilación oficial de Logto han sido modificados. Es posible que el soporte de Logto no pueda ayudar con problemas causados por código modificado. No está permitido alterar la verificación de licencias según los Términos de Suscripción Autoalojada.',
    build_integrity_terms_action: 'Ver términos',
  },
  members: {
    card_title: 'Administra los inquilinos de forma más segura con Logto Cloud',
    card_description:
      'Agrega administradores o colaboradores a tu inquilino sin compartir una sola cuenta de administrador.',
    card_action: 'Explorar Logto Cloud',
    self_hosted_card_title:
      'Administra los inquilinos de forma más segura con los planes autoalojados',
    self_hosted_card_description:
      'Agrega administradores o colaboradores a tu inquilino sin compartir una sola cuenta de administrador.',
    self_hosted_card_action: 'Explorar los planes autoalojados',
  },
  settings: {
    title: 'CONFIGURACIONES',
    description:
      'Establezca el nombre del inquilino y vea la región de alojamiento de sus datos y el tipo de inquilino.',
    tenant_id: 'ID del inquilino',
    tenant_name: 'Nombre del inquilino',
    tenant_instance: 'Selecciona tu instancia',
    tenant_instance_description:
      'Selecciona dónde se alojará tu inquilino. Elige Logto Cloud para infraestructura compartida pública o una instancia privada para recursos dedicados.',
    tenant_region: 'Región de alojamiento de datos',
    tenant_region_description:
      'La ubicación física donde se alojan sus recursos de inquilino (usuarios, aplicaciones, etc.). Esto no se puede cambiar después de la creación.',
    tenant_region_tip:
      'Sus recursos de inquilino se alojan en {{region}}. <a>Obtener más información</a>',
    environment_tag_development: 'Desarrollo',
    environment_tag_production: 'Producción',
    tenant_type: 'Tipo de inquilino',
    development_description:
      'Solo para pruebas y no debe usarse en producción. No se requiere suscripción. Tiene todas las características profesionales pero tiene limitaciones como un banner de inicio de sesión.',
    production_description:
      'Destinado para aplicaciones que son utilizadas por usuarios finales y pueden requerir una suscripción paga.',
    tenant_info_saved: 'Información del inquilino guardada correctamente.',
    tenant_mfa: 'Autenticación multifactor',
    tenant_mfa_description:
      'Requiere que tus miembros configuren la autenticación multifactor para acceder a este inquilino.',
    oss_description: 'Administra cómo los miembros acceden a la Consola en esta instancia.',
    tenant_mfa_confirm_title: '¿Requerir MFA para todos los miembros?',
    tenant_mfa_confirm_description:
      'Estos miembros aún no han configurado MFA. Seguirán con la sesión iniciada y se les pedirá que lo configuren la próxima vez que inicien sesión:',
    tenant_mfa_confirm_self:
      'Tú tampoco has configurado MFA. Configúralo en los ajustes de tu cuenta antes de tu próximo inicio de sesión.',
    tenant_mfa_confirm_button: 'Requerir MFA',
    tenant_mfa_setup_required:
      'Este inquilino requiere autenticación multifactor. Configúrala ahora o se te pedirá en tu próximo inicio de sesión.',
    tenant_mfa_setup_action: 'Configurar MFA',
    enterprise_sso: 'Enterprise SSO',
    enterprise_sso_description:
      'Disponible en planes de pago. Contáctenos para habilitar Enterprise SSO para que todos los miembros puedan iniciar sesión en Logto Cloud Console usando el proveedor de identidad de su organización.',
  },
  full_env_tag: {
    development: 'Desarrollo',
    production: 'Producción',
  },
  view_only: {
    tag: 'Solo lectura',
    notification:
      'Tienes acceso de solo lectura a este inquilino. Pide a un administrador del inquilino si necesitas hacer cambios.',
    hidden: 'Oculto para lectores',
  },
  linked_tenant: {
    development: 'Inquilino de desarrollo asociado',
    production: 'Inquilino de producción vinculado',
    not_linked: 'Sin vincular',
    unlinked_dev_description:
      'En la configuración de tu inquilino Pro o Enterprise, vincula este inquilino como su inquilino de desarrollo asociado. Luego podrás elegir hasta 10 usuarios de prueba para conservarlos durante más de 90 días.',
    placeholder: 'Selecciona un inquilino de desarrollo',
    description:
      'Puedes conservar hasta 10 usuarios de prueba durante más de 90 días en el inquilino de desarrollo asociado.',
    dev_description:
      'Este inquilino está vinculado a uno de producción y puede conservar hasta 10 usuarios de prueba durante más de 90 días.',
    free_description:
      'Para vincular un inquilino de desarrollo se necesita un plan Pro o Enterprise.',
    link: 'Vincular inquilino',
    unlink: 'Desvincular',
    no_tenants:
      'No hay inquilinos disponibles. Debes ser administrador de un inquilino de desarrollo sin vincular.',
    unlink_title: '¿Desvincular {{devTenant}} de {{tenant}}?',
    unlink_warning:
      'En la próxima limpieza programada, Logto Cloud eliminará todas las cuentas de usuario de {{tenant}} que tengan más de 90 días de antigüedad.',
    convert:
      '{{devTenant}} es el inquilino de desarrollo asociado a {{tenant}}. Una vez completada la conversión, se desvincularán automáticamente y todos los usuarios permanecerán en {{devTenant}}.',
    cancel:
      'Al cambiar al plan gratuito, se desvinculará de inmediato tu inquilino de desarrollo asociado.',
    delete_dev: 'Al eliminar este inquilino, se desvinculará automáticamente de {{tenant}}.',
    delete_production:
      'Al eliminar este inquilino, se desvinculará automáticamente el inquilino de desarrollo asociado.',
  },
  deletion_card: {
    title: 'ELIMINAR',
    tenant_deletion: 'Eliminar inquilino',
    tenant_deletion_description:
      'Eliminar el inquilino resultará en la eliminación permanente de todos los datos de usuario y configuraciones asociadas. Por favor, proceda con precaución.',
    tenant_deletion_button: 'Eliminar inquilino',
  },
  leave_tenant_card: {
    title: 'ABANDONAR',
    leave_tenant: 'Abandonar inquilino',
    leave_tenant_description:
      'Cualquier recurso en el inquilino se mantendrá pero ya no tendrá acceso a este inquilino.',
    last_admin_note:
      'Para abandonar este inquilino, asegúrese de que al menos otro miembro tenga el rol de Administrador.',
  },
  create_modal: {
    title: 'Crear inquilino',
    subtitle: 'Crea un nuevo inquilino que tenga recursos y usuarios aislados.',
    tenant_id: 'ID del inquilino',
    tenant_usage_purpose: '¿Para qué desea usar este inquilino?',
    development_description:
      'Solo para pruebas y no debe usarse en producción. No se requiere suscripción.',
    development_description_for_private_regions:
      'Solo para pruebas y no debe usarse en producción.',
    development_hint:
      'Tiene todas las características profesionales pero tiene limitaciones como un banner de inicio de sesión.',
    production_description: 'Para uso de usuarios finales y puede requerir una suscripción paga.',
    available_plan: 'Plan disponible:',
    create_button: 'Crear inquilino',
    tenant_name_placeholder: 'Mi inquilino',
    tenant_created: 'Inquilino creado con éxito.',
    invitation_failed:
      'Algunas invitaciones no se pudieron enviar. Inténtalo de nuevo en Configuraciones -> Miembros más tarde.',
    tenant_type_description: 'Esto no se puede cambiar después de la creación.',
    tenant_id_invalid:
      'El ID del inquilino solo puede contener letras minúsculas, números y guiones, y no debe exceder {{max}} caracteres.',
    tenant_id_placeholder: 'Su ID de inquilino',
    tenant_id_tip:
      'Personalice el ID del inquilino. Si se deja vacío, Logto generará un ID predeterminado. El ID del inquilino no se puede cambiar después de la creación.',
  },
  dev_tenant_migration: {
    title:
      '¡Ahora puedes probar nuestras características Pro de forma gratuita creando un nuevo "inquilino de Desarrollo"!',
    affect_title: '¿Cómo te afecta esto?',
    hint_1:
      'Estamos reemplazando las antiguas <strong>etiquetas de entorno</strong> con dos nuevos tipos de inquilinos: <strong>"Desarrollo"</strong> y <strong>"Producción"</strong>.',
    hint_2:
      'Para garantizar una transición sin problemas y funcionalidad ininterrumpida, los inquilinos creados anteriormente se elevarán al tipo de inquilino <strong>Producción</strong> junto con su suscripción anterior.',
    hint_3: 'No te preocupes, todas tus otras configuraciones permanecerán iguales.',
    about_tenant_type: 'Sobre el tipo de inquilino',
  },
  delete_modal: {
    title: 'Eliminar inquilino',
    description_line1:
      '¿Está seguro de que desea eliminar su inquilino "<span>{{name}}</span>" con la etiqueta de sufijo de entorno "<span>{{tag}}</span>"? Esta acción no se puede deshacer y resultará en la eliminación permanente de todos sus datos e información del inquilino.',
    messaging_credits:
      'Aún tiene {{balance}} USD en créditos de mensajería. Tras la eliminación, no podrá usar estos créditos ni ver las facturas en la consola. El reembolso no es automático. Para solicitarlo, <supportLink>contacte con soporte</supportLink> antes de eliminar el inquilino. <invoiceLink>Guarde sus facturas</invoiceLink> primero.',
    description_line2:
      'Antes de eliminar el inquilino, tal vez podamos ayudarlo. <span><a>Contacte con nosotros por correo electrónico</a></span>',
    description_line3:
      'Si desea continuar, ingrese el nombre del inquilino "<span>{{name}}</span>" para confirmar.',
    delete_button: 'Eliminar permanentemente',
    cannot_delete_title: 'No se puede eliminar este inquilino',
    cannot_delete_description:
      'Lo siento, no puedes eliminar este inquilino en este momento. Asegúrate de estar en el Plan Gratuito y haber pagado todas las facturas pendientes.',
  },
  leave_tenant_modal: {
    description: '¿Está seguro de que desea abandonar este inquilino?',
    leave_button: 'Abandonar',
  },
  tenant_landing_page: {
    title: 'Todavía no has creado un inquilino',
    description:
      'Para empezar a configurar tu proyecto con Logto, por favor crea un nuevo inquilino. Si necesitas cerrar la sesión o eliminar tu cuenta, simplemente haz clic en el botón de avatar en la esquina superior derecha.',
    create_tenant_button: 'Crear inquilino',
  },
  status: {
    mau_exceeded: 'Límite MAU excedido',
    token_exceeded: 'Token excedido',
    suspended: 'Suspendido',
    overdue: 'Vencido',
  },
  tenant_suspended_page: {
    title: 'Inquilino suspendido. Contáctenos para restaurar el acceso.',
    description_1:
      'Lamentamos informarle que su cuenta de inquilino ha sido suspendida temporalmente debido a un uso indebido, que incluye exceder los límites de MAU, pagos atrasados ​​u otras acciones no autorizadas.',
    description_2:
      'Si necesita aclaraciones adicionales, tiene alguna inquietud o desea restaurar la funcionalidad completa y desbloquear sus inquilinos, no dude en contactarnos de inmediato.',
  },
  production_tenant_notification: {
    text: 'Estás en un inquilino de desarrollo para pruebas gratuitas. Crea un inquilino de producción para ponerlo en marcha.',
    action: 'Crear inquilino',
  },
};

export default Object.freeze(tenants);
