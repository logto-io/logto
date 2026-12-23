const oidc_configs = {
  sessions_card_title: 'Sessões do Logto',
  sessions_card_description:
    'Personalize a política de sessão armazenada pelo servidor de autorização do Logto. Regista o estado global de autenticação do utilizador para ativar SSO e permitir reautenticação silenciosa entre aplicações.',
  session_max_ttl_in_days: 'Tempo de vida máximo da sessão (TTL) em dias',
  session_max_ttl_in_days_tip:
    'Um limite absoluto de duração desde a criação da sessão. Independentemente da atividade, a sessão termina quando esta duração fixa expira.',
  cloud_private_key_rotation_notice:
    'No Logto Cloud, a rotação de chaves privadas entra em vigor após um período de carência de 4 horas.',
  conformance_card_title: 'Conformidade com o OIDC',
  conformance_card_description:
    'Escolha se os tokens de ID e as respostas de userinfo devem seguir rigorosamente a norma OIDC.',
  updated_at_in_seconds: 'Devolver `updated_at` em segundos',
  updated_at_in_seconds_description:
    'Devolva `updated_at` em segundos desde o início da época Unix, conforme exigido pelo OIDC. Quando esta definição está desativada, o Logto utiliza o formato anterior em milissegundos. A alteração desta definição também afeta as aplicações SAML que mapeiam `updated_at`.',
  demo_apps_card_title: 'Aplicações de demonstração integradas',
  enable_demo_apps: 'Ativar aplicações de demonstração',
  demo_apps_description:
    'Permita que os utilizadores testem o início de sessão na pré-visualização em direto e o fluxo de autorização de dispositivos. Desativar esta opção desativa as duas páginas de demonstração e os respetivos clientes OIDC.',
  demo_apps_disabled_tip: 'As aplicações de demonstração estão desativadas para este inquilino.',
  demo_apps_settings: 'Ir para as definições',
  demo_apps_disabled:
    'A pré-visualização em direto não está disponível porque as aplicações de demonstração estão desativadas para este inquilino.',
};

export default Object.freeze(oidc_configs);
