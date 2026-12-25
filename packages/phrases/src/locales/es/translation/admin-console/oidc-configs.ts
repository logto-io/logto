const oidc_configs = {
  sessions_card_title: 'Sesiones de Logto',
  sessions_card_description:
    'Personalice la política de sesión almacenada por el servidor de autorización de Logto. Registra el estado global de autenticación del usuario para habilitar SSO y permitir la reautenticación silenciosa entre aplicaciones.',
  session_max_ttl_in_days: 'Tiempo de vida máximo de la sesión (TTL) en días',
  session_max_ttl_in_days_tip:
    'Un límite de vida útil absoluto desde la creación de la sesión. Independientemente de la actividad, la sesión termina cuando transcurre esta duración fija.',
  cloud_private_key_rotation_notice:
    'En Logto Cloud, la rotación de claves privadas surte efecto después de un período de gracia de 4 horas.',
  conformance_card_title: 'Conformidad con OIDC',
  conformance_card_description:
    'Elija si los tokens de ID y las respuestas de userinfo deben seguir estrictamente el estándar OIDC.',
  updated_at_in_seconds: 'Devolver `updated_at` en segundos',
  updated_at_in_seconds_description:
    'Devolver `updated_at` en segundos desde el inicio de la época Unix, como exige OIDC. Si esta opción está desactivada, Logto usa su formato anterior en milisegundos. Cambiar esta opción también afecta a las aplicaciones SAML que asignan `updated_at` a un atributo.',
  demo_apps_card_title: 'Aplicaciones de demostración integradas',
  enable_demo_apps: 'Activar aplicaciones de demostración',
  demo_apps_description:
    'Permite probar el inicio de sesión en la vista previa en vivo y el flujo de autorización de dispositivos. Si desactivas esta opción, se deshabilitarán ambas páginas de demostración y sus clientes OIDC.',
  demo_apps_disabled_tip:
    'Las aplicaciones de demostración están desactivadas para este inquilino.',
  demo_apps_settings: 'Ir a la configuración',
  demo_apps_disabled:
    'La vista previa en vivo no está disponible porque las aplicaciones de demostración están desactivadas para este inquilino.',
};

export default Object.freeze(oidc_configs);
