const oidc_configs = {
  sessions_card_title: 'Sessões do Logto',
  sessions_card_description:
    'Personalize a política de sessão armazenada pelo servidor de autorização do Logto. Ela registra o estado global de autenticação do usuário para habilitar SSO e permitir reautenticação silenciosa entre aplicativos.',
  session_max_ttl_in_days: 'Tempo de vida máximo da sessão (TTL) em dias',
  session_max_ttl_in_days_tip:
    'Um limite absoluto de duração a partir da criação da sessão. Independentemente da atividade, a sessão termina quando essa duração fixa expira.',
  cloud_private_key_rotation_notice:
    'No Logto Cloud, a rotação de chaves privadas entra em vigor após um período de carência de 4 horas.',
  conformance_card_title: 'Conformidade com o OIDC',
  conformance_card_description:
    'Escolha se os tokens de ID e as respostas de userinfo devem seguir rigorosamente o padrão OIDC.',
  updated_at_in_seconds: 'Retornar `updated_at` em segundos',
  updated_at_in_seconds_description:
    'Retorne `updated_at` em segundos desde o início da época Unix, conforme exigido pelo OIDC. Quando essa configuração está desativada, o Logto usa o formato anterior em milissegundos. A alteração dessa configuração também afeta os aplicativos SAML que mapeiam `updated_at`.',
  demo_apps_card_title: 'Aplicativos de demonstração integrados',
  enable_demo_apps: 'Ativar aplicativos de demonstração',
  demo_apps_description:
    'Permita que os usuários testem o login na prévia ao vivo e o fluxo de autorização de dispositivos. Desativar essa opção desabilita as duas páginas de demonstração e seus clientes OIDC.',
  demo_apps_disabled_tip: 'Os aplicativos de demonstração estão desativados para este tenant.',
  demo_apps_settings: 'Ir para as configurações',
  demo_apps_disabled:
    'A prévia ao vivo está indisponível porque os aplicativos de demonstração estão desativados para este tenant.',
};

export default Object.freeze(oidc_configs);
