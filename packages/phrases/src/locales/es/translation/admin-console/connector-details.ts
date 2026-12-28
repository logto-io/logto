const connector_details = {
  page_title: 'Detalles del conector',
  back_to_connectors: 'Volver a conectores',
  check_readme: 'Ver el archivo README',
  settings: 'Configuraciones generales',
  settings_description:
    'Integrar proveedores de terceros para inicio de sesión rápido en redes sociales y vinculación de cuentas sociales',
  setting_description_with_token_storage_supported:
    'Integre proveedores de terceros para inicio de sesión rápido en redes sociales, vinculación de cuentas sociales y acceso a la API.',
  email_connector_settings_description:
    'Integra con tu proveedor de servicios de correo electrónico para habilitar el registro y el inicio de sesión sin contraseña por correo electrónico para los usuarios finales.',
  email_sync: {
    label: 'Desactivar la sincronización del correo electrónico',
    description:
      'Activa esta opción para dejar de sincronizar la dirección de correo del proveedor con el perfil del usuario.',
    tips: {
      'amazon-universal':
        'Amazon no indica si ha verificado el campo «email». Al desactivar la sincronización, la dirección solo se conserva en «rawData».',
      'azuread-universal':
        'Microsoft Graph no indica si se ha verificado el atributo «mail». Un administrador del directorio puede asignarle cualquier dirección. Al desactivar la sincronización, la dirección solo se conserva en «rawData».',
      'dingtalk-web':
        'DingTalk no indica si ha verificado el campo «email». Al desactivar la sincronización, la dirección solo se conserva en «rawData».',
      'facebook-universal':
        'Facebook no indica si ha verificado el campo «email». Al desactivar la sincronización, la dirección solo se conserva en «rawData».',
      'feishu-web':
        'Feishu no indica si se ha verificado el campo «email». Un administrador del inquilino importa la dirección como dato de contacto. Al desactivar la sincronización, la dirección solo se conserva en «rawData».',
      'naver-universal':
        'Naver no indica si se ha verificado el campo «email». El usuario puede indicar una dirección externa. Al desactivar la sincronización, la dirección solo se conserva en «rawData».',
      'wecom-universal':
        'WeCom no indica si se ha verificado el campo «email». Un administrador o la sincronización de contactos pueden cambiar la dirección. Al desactivar la sincronización, la dirección solo se conserva en «rawData».',
      oauth2:
        'OAuth 2.0 no define una forma estándar de indicar si se ha verificado la dirección asignada a «email» desde el endpoint de información del usuario. Al desactivar la sincronización, la dirección solo se conserva en «rawData».',
      saml: 'SAML no define una forma estándar de indicar si se ha verificado el atributo asignado a «email» en la asignación del perfil (Profile Mapping). Al desactivar la sincronización, la dirección se excluye del perfil sincronizado.',
    },
  },
  email_sync_warning:
    'La sincronización del correo electrónico está activada. Logto puede vincular cuentas por dirección de correo electrónico. Asegúrate de que el proveedor verifique que las direcciones de correo electrónico pertenecen a los usuarios.',
  parameter_configuration: 'Configuración de parámetros',
  test_connection: 'Prueba',
  save_error_empty_config: 'Por favor, ingrese la configuración',
  send: 'Enviar',
  send_error_invalid_format: 'Entrada no válida',
  edit_config_label: 'Ingrese su JSON aquí',
  test_email_sender: 'Probar su conector de correo electrónico',
  test_sms_sender: 'Probar su conector de SMS',
  test_email_placeholder: 'john.doe@example.com',
  test_sms_placeholder: '+1 555-123-4567',
  test_message_sent: 'Mensaje de prueba enviado',
  test_sender_description:
    'Logto utiliza la plantilla "Generic" para realizar pruebas. Recibirá un mensaje si su conector está configurado correctamente.',
  options_change_email: 'Cambiar conector de correo electrónico',
  options_change_sms: 'Cambiar conector de SMS',
  connector_deleted: 'El conector ha sido eliminado con éxito',
  type_email: 'Conector de correo electrónico',
  type_sms: 'Conector de SMS',
  type_social: 'Conector social',
  in_used_social_deletion_description:
    'Este conector se utiliza en su experiencia de inicio de sesión. Al eliminarlo, la experiencia de inicio de sesión de <name/> se eliminará en la configuración de la experiencia de inicio de sesión. Deberá reconfigurarlo si decide agregarlo nuevamente.',
  in_used_passwordless_deletion_description:
    'Este {{name}} se utiliza en su experiencia de inicio de sesión. Al eliminarlo, su experiencia de inicio de sesión no funcionará correctamente hasta que resuelva el conflicto. Deberá reconfigurarlo si decide agregarlo nuevamente.',
  deletion_description:
    'Está eliminando este conector. No se puede deshacer, y deberá reconfigurarlo si decide agregarlo nuevamente.',
  logto_email: {
    total_email_sent: 'Total de correos electrónicos enviados: {{value, number}}',
    total_email_sent_tip:
      'Logto utiliza SendGrid para correo electrónico integrado seguro y estable. Es completamente gratuito de usar. <a>Más información</a>',
    hosted_email_usage: {
      daily: 'Diario <value>{{usage, number}}</value> / {{limit, number}}',
      daily_unlimited: 'Diario <value>{{usage, number}}</value>',
      monthly: 'Mensual <value>{{usage, number}}</value> / {{limit, number}}',
      monthly_unlimited: 'Mensual <value>{{usage, number}}</value>',
      tip: 'Los planes Free y Development incluyen límites diarios y mensuales del servicio de correo integrado.',
      email: 'Correo integrado',
      count_only: 'Sin cargos por exceso',
      billing_starts:
        'El exceso se cobrará a partir del primer ciclo que comience el {{date}} o después.',
      rate: '{{rate}} por cada 1000 correos adicionales',
      overage: 'Exceso: {{cost}}',
      banner: {
        low_balance:
          'Tu cuota de correos está a punto de agotarse. <wallet>Recarga tu saldo</wallet> para seguir enviando correos.',
        insufficient_balance:
          'Se ha detenido el envío de correo integrado. <wallet>Recarga tu saldo</wallet> para enviar más correos.',
        spend_limit:
          'Se ha detenido el envío de correo integrado. <wallet>Revisa el límite de gasto diario en correos</wallet>.',
        approaching_both:
          'Tu cuota de correos está a punto de agotarse. <wallet>Recarga tu saldo y aumenta el límite de gasto diario en correos</wallet> para seguir enviándolos cuando se agote.',
        blocked_by_both:
          'Se ha detenido el envío de correo integrado. <wallet>Recarga tu saldo y aumenta el límite de gasto diario en correos</wallet> para reanudar el envío.',
        approaching:
          'Estás alcanzando el límite de envío de tu servicio de correo integrado de Logto. <provider>Conecta tu propio proveedor de correo</provider> o <upgrade>mejora tu plan</upgrade> para seguir usando el servicio de correo integrado de Logto.',
        reached:
          'Has alcanzado el límite de envío de tu servicio de correo integrado de Logto, lo que puede interrumpir los correos de inicio de sesión. <provider>Conecta tu propio proveedor de correo</provider> o <upgrade>mejora tu plan</upgrade> para seguir usando el servicio de correo integrado de Logto.',
      },
    },
    email_template_title: 'Plantilla de correo electrónico',
    template_description:
      'El correo electrónico integrado utiliza plantillas predeterminadas para la entrega sin problemas de correos electrónicos de verificación. No se requiere configuración, y puede personalizar la información básica de la marca.',
    template_description_link_text: 'Ver plantillas',
    description_action_text: 'Ver plantillas',
    from_email_field: 'Correo electrónico de origen',
    sender_name_field: 'Nombre del remitente',
    sender_name_tip:
      'Personalice el nombre del remitente para los correos electrónicos. Si se deja en blanco, se utilizará "Verification" como nombre predeterminado.',
    sender_name_placeholder: 'Su nombre de remitente',
    company_information_field: 'Información de la empresa',
    company_information_description:
      'Muestre el nombre de su empresa, dirección o código postal en la parte inferior de los correos electrónicos para mejorar la autenticidad.',
    company_information_placeholder: 'Información básica de su empresa',
    email_logo_field: 'Logo del correo electrónico',
    email_logo_tip:
      'Muestre el logotipo de su marca en la parte superior de los correos electrónicos. Use la misma imagen tanto para el modo claro como para el modo oscuro.',
    urls_not_allowed: 'Las URL no están permitidas',
    test_notes: 'Logto utiliza la plantilla "Generic" para realizar pruebas.',
  },
  google_one_tap: {
    title: 'Google One Tap',
    description:
      'Google One Tap es una forma segura y fácil para que los usuarios inicien sesión en tu sitio web.',
    enable_google_one_tap: 'Habilitar Google One Tap',
    enable_google_one_tap_description:
      'Habilita Google One Tap en tu experiencia de inicio de sesión: Permite que los usuarios se registren o inicien sesión rápidamente con su cuenta de Google si ya han iniciado sesión en su dispositivo.',
    configure_google_one_tap: 'Configurar Google One Tap',
    auto_select: 'Seleccionar credencial automáticamente si es posible',
    close_on_tap_outside: 'Cancelar el aviso si el usuario hace clic/toca fuera',
    itp_support: 'Habilitar <a>UX de One Tap mejorado en navegadores ITP</a>',
  },
  sign_in_experience: {
    in_use: 'Habilitado para iniciar sesión',
    not_in_use: 'Deshabilitado para iniciar sesión',
  },
  email_logs: {
    title: 'Registros de correo electrónico',
    time: 'Hora',
    recipient: 'Destinatario',
    recipient_placeholder: 'Buscar por dirección completa del destinatario',
    template_type: 'Tipo de plantilla',
    status: 'Estado',
    status_sent: 'Enviado',
    status_failed: 'Fallido',
    language_tag: 'Idioma',
    provider_message_id: 'ID del mensaje del proveedor',
    previous_page: 'Anterior',
    next_page: 'Siguiente',
  },
};

export default Object.freeze(connector_details);
