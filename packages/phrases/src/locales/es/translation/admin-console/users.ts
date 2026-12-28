const users = {
  page_title: 'Gestión de usuarios',
  title: 'Gestión de usuarios',
  subtitle:
    'Administrar identidades de usuario, incluyendo la creación de usuarios, la edición de información de usuario, la visualización de registros de usuario, la restablecimiento de contraseña y la eliminación de usuarios.',
  create: 'Agregar usuario',
  create_subtitle: 'Proporcione al menos uno de los siguientes campos para continuar.',
  error_missing_identifier: 'Debe proporcionar al menos un identificador para crear un usuario.',
  user_name: 'Usuario',
  application_name: 'De la aplicación',
  latest_sign_in: 'Último inicio de sesión',
  create_form_username: 'Nombre de usuario',
  create_form_password: 'Contraseña',
  create_form_name: 'Nombre completo',
  placeholder_name: 'Fulano de Tal',
  placeholder_email: 'fulano@example.com',
  placeholder_username: 'user123',
  placeholder_phone: '+34 123 456 789',
  unnamed: 'Sin nombre',
  search: 'Buscar por nombre, correo electrónico, teléfono o nombre de usuario',
  check_user_detail: 'Ver detalles del usuario',
  placeholder_title: 'Gestión de usuarios',
  placeholder_description:
    'Cada usuario tiene un perfil que contiene toda su información. Consta de datos básicos, identidades sociales y datos personalizados.',
  dev_tenant_data_retention_notice:
    'En los tenants de desarrollo, las cuentas de usuario con más de 90 días se eliminan automáticamente. <a>Más información</a>',
  retention: {
    unlinked_notice:
      'En los tenants de desarrollo, las cuentas de usuario con más de 90 días se eliminan automáticamente. Vincula este tenant a un tenant Pro o Enterprise y luego elige qué usuarios de prueba quieres conservar. <a>Más información</a>',
    linked_notice:
      'Logto Cloud elimina las cuentas de este tenant de desarrollo con más de 90 días, salvo las marcadas para conservarse. <a>Más información</a>',
    retained: 'Conservado',
    counter: '{{total}} de {{limit}} conservados',
    retain: 'Conservar usuario',
    stop: 'Dejar de conservar',
    stop_title: '¿Dejar de conservar a {{name}}?',
    stop_warning:
      'Logto Cloud eliminará esta cuenta en la próxima limpieza programada si para entonces tiene más de 90 días.',
    limit_reached: 'Ya se conservan {{limit}} usuarios. Deja de conservar a otro usuario primero.',
    saved: 'Se conservará al usuario.',
    stopped: 'Ya no se conservará al usuario.',
    unlinked: 'Este inquilino ya no está vinculado a un inquilino de producción.',
  },
};

export default Object.freeze(users);
