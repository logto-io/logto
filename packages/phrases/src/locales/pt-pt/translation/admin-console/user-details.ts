const user_details = {
  page_title: 'Detalhes do utilizador',
  back_to_users: 'Voltar à gestão de utilizadores',
  created_title: 'Este utilizador foi criado com sucesso',
  created_guide: 'Aqui está a informação para ajudar o utilizador no processo de login.',
  created_email: 'Endereço de email:',
  created_phone: 'Número de telefone:',
  created_username: 'Nome de utilizador:',
  created_password: 'Palavra-passe:',
  menu_delete: 'eliminar',
  delete_description:
    'Esta ação não pode ser desfeita. Isso irá eliminar o utilizador permanentemente.',
  deleted: 'O utilizador foi eliminado com sucesso',
  reset_password: {
    reset_title: 'Tem a certeza de que deseja redefinir a palavra-passe?',
    generate_title: 'Tem a certeza de que deseja gerar uma palavra-passe?',
    content:
      'Esta ação não pode ser desfeita. Isso irá redefinir as informações de login do utilizador.',
    reset_complete: 'Este utilizador foi redefinido',
    generate_complete: 'A palavra-passe foi gerada',
    new_password: 'Nova palavra-passe:',
    password: 'Palavra-passe:',
  },
  expire_password: {
    button: 'Expirar',
    title: 'Tem a certeza de que deseja expirar esta palavra-passe?',
    content:
      'O utilizador será solicitado a redefinir a sua palavra-passe no próximo início de sessão. Esta ação não pode ser desfeita.',
    success: 'A palavra-passe do utilizador foi marcada como expirada.',
    not_enabled_tooltip: 'A política de expiração de palavra-passe não está ativada.',
  },
  tab_settings: 'Definições',
  tab_roles: 'Funções de usuário',
  tab_logs: 'Registos do utilizador',
  tab_organizations: 'Organizações',
  authentication: 'Autenticação',
  authentication_description:
    'Cada utilizador tem um perfil que contém todas as informações do utilizador. Consiste em dados básicos, identidades sociais e dados personalizados.',
  user_profile: 'Perfil de utilizador',
  field_email: 'Endereço de email',
  field_phone: 'Número de telefone',
  field_username: 'Nome de utilizador',
  field_password: 'Palavra-passe',
  field_name: 'Nome',
  field_avatar: 'URL da imagem do avatar',
  field_avatar_placeholder: 'https://your.cdn.domain/avatar.png',
  field_custom_data: 'Dados personalizados',
  field_custom_data_tip:
    'Informações adicionais do utilizador não listadas nas propriedades predefinidas, ex: idioma preferido pelo utilizador.',
  field_profile: 'Perfil',
  field_profile_tip:
    'Reivindicações adicionais do padrão OpenID Connect que não estão incluídas nas propriedades do usuário. Note que todas as propriedades desconhecidas serão removidas. Consulte a <a>referência da propriedade do perfil</a> para mais informações.',
  field_connectors: 'Conexões sociais',
  field_sso_connectors: 'Conexões empresariais',
  custom_data_invalid: 'Os dados personalizados devem ser um objeto JSON válido',
  profile_invalid: 'O perfil deve ser um objeto JSON válido',
  password_already_set: 'Palavra-passe já definida',
  no_password_set: 'Nenhuma palavra-passe definida',
  connectors: {
    connectors: 'Conectores',
    user_id: 'ID do utilizador',
    remove: 'Remover',
    connected: 'Este utilizador está conectado a múltiplos conectores sociais.',
    not_connected: 'O utilizador não está conectado a nenhum conector social',
    deletion_confirmation:
      'Está a remover a identidade existente <name/>. Tem a certeza de que deseja continuar?',
  },
  sso_connectors: {
    connectors: 'Conetores',
    enterprise_id: 'ID da empresa',
    connected:
      'Este utilizador está conectado a múltiplos provedores de identidade empresarial para Início de Sessão Único.',
    not_connected:
      'O utilizador não está conectado a nenhum provedor de identidade empresarial para Início de Sessão Único.',
  },
  mfa: {
    field_name: 'Autenticação de dois fatores',
    require_mfa: 'Exigir configuração de MFA',
    require_mfa_description:
      'Este utilizador tem de configurar pelo menos um fator de MFA antes de concluir a sessão. Não pode ignorar a configuração.',
    field_description: 'Este utilizador ativou fatores de autenticação de 2 etapas.',
    name_column: 'Autenticação de dois fatores',
    implicit_factor_tip:
      'Este utilizador tem um email ou número de telefone verificado, por isso conta para a verificação em 2 passos sem ter sido configurado. Para contar apenas os utilizadores que a configuraram, altere "Verificação em 2 passos por email/SMS" na página de autenticação multifator.',
    not_counted_factor_tip:
      'Este fator não conta para a verificação em 2 passos, porque o utilizador não tem um email ou número de telefone principal correspondente, ou o fator está desativado na página de autenticação multifator. Pode removê-lo.',
    field_description_empty: 'Este utilizador não ativou fatores de autenticação de 2 passos.',
    deletion_confirmation:
      'Está a remover o existente <name/> para a verificação em duas etapas. Tem a certeza de que deseja continuar?',
  },
  passkey: {
    field_name: 'Chaves de acesso',
    field_description_empty: 'Este utilizador não ativou o início de sessão com chave de acesso.',
    deletion_confirmation:
      'Está a remover a chave de acesso existente <name/> para o início de sessão. Tem a certeza de que deseja continuar?',
  },
  suspended: 'suspenso',
  suspend_user: 'Suspender utilizador',
  suspend_user_reminder:
    'Tem a certeza de que deseja suspender este utilizador? O utilizador não conseguirá entrar na sua aplicação e não será capaz de obter um novo Token de acesso após o termo atual. Além disso, qualquer pedido API feito por este utilizador irá falhar.',
  suspend_action: 'Suspender',
  user_suspended: 'O utilizador foi suspenso.',
  reactivate_user: 'Reativar utilizador',
  reactivate_user_reminder:
    'Tem a certeza de que deseja reativar este utilizador? Isso permitirá tentativas de login para este utilizador.',
  reactivate_action: 'Reativar',
  user_reactivated: 'O utilizador foi reativado.',
  unlock_user: 'Desbloquear utilizador',
  unlock_user_reminder:
    'Tem a certeza de que pretende desbloquear este utilizador? Isto irá limpar todos os bloqueios causados por tentativas de início de sessão e verificação de segurança falhadas. Desbloqueie manualmente apenas se tiver confirmado a identidade do utilizador e garantido que não houve tentativas de acesso não autorizadas.',
  unlock_action: 'Desbloquear',
  user_unlocked: 'O utilizador foi desbloqueado.',
  roles: {
    name_column: 'Função de usuário',
    description_column: 'Descrição',
    assign_button: 'Atribuir funções',
    delete_description:
      'Esta ação irá remover esta função deste utilizador. A função em si ainda existirá, mas não estará mais associada a este utilizador.',
    deleted: '{{name}} foi removido do utilizador com sucesso.',
    assign_title: 'Atribuir funções a {{name}}',
    assign_subtitle:
      'Encontre funções de usuário apropriadas pesquisando por nome, descrição ou ID de função.',
    assign_role_field: 'Atribuir funções',
    role_search_placeholder: 'Pesquisar pelo nome da função',
    added_text: '{{value, number}} adicionados',
    assigned_user_count: '{{value, number}} utilizador(es)',
    confirm_assign: 'Atribuir funções',
    role_assigned: 'Função(ões) atribuída(s) com sucesso',
    search: 'Pesquisar pelo nome, descrição ou ID da função',
    empty: 'Nenhuma função disponível',
  },
  warning_no_sign_in_identifier:
    'O utilizador precisa de ter pelo menos um dos identificadores de início de sessão (nome de utilizador, e-mail, número de telefone ou redes sociais) para iniciar sessão. Tem a certeza de que quer continuar?',
  personal_access_tokens: {
    title: 'Token de acesso pessoal',
    title_other: 'Tokens de acesso pessoal',
    title_short: 'token',
    empty: 'O utilizador não possui nenhum token de acesso pessoal.',
    create: 'Criar novo token',
    tip: 'Tokens de acesso pessoal (PATs) fornecem uma maneira segura para os utilizadores concederem tokens de acesso sem usar as suas credenciais e login interativo. Isso é útil para CI/CD, scripts ou aplicações que precisam acessar recursos programaticamente.',
    value: 'Valor',
    created_at: 'Criado em',
    expires_at: 'Expira em',
    never: 'Nunca',
    create_new_token: 'Criar novo token',
    delete_confirmation:
      'Esta ação não pode ser desfeita. Tem a certeza de que deseja eliminar este token?',
    expired: 'Expirado',
    expired_tooltip: 'Este token expirou em {{date}}.',
    create_modal: {
      title: 'Criar token de acesso pessoal',
      expiration: 'Expiração',
      expiration_description: 'O token expirará em {{date}}.',
      expiration_description_never:
        'O token nunca expirará. Recomendamos definir uma data de expiração para maior segurança.',
      days: '{{count}} dia',
      days_other: '{{count}} dias',
      created: 'O token {{name}} foi criado com sucesso.',
    },
    edit_modal: {
      title: 'Editar token de acesso pessoal',
      edited: 'O token {{name}} foi editado com sucesso.',
    },
  },
  sessions: {
    title: 'Sessões',
    description:
      'Gerir sessões mantidas pelo Servidor de Autorização Logto. Revogar uma sessão Logto aqui impede o consentimento automático em futuras solicitações de autorização.',
    field_name: 'Sessões',
    multiple_signed_in: 'Este utilizador iniciou sessão em vários dispositivos ou navegadores.',
    not_found:
      'Nenhuma sessão Logto ativa encontrada. O utilizador não está atualmente logado em nenhum dispositivo.',
    name_column: 'Nome',
    session_id_column: 'ID da sessão',
    location_column: 'Localização',
    browser_on_os: '{{browser}} em {{os}}',
    user: 'Utilizador',
    applications: 'Aplicações',
    signed_in_at: 'Último início de sessão',
    ip: 'IP',
    browser_name: 'Nome do navegador',
    os_name: 'Nome do sistema operativo',
    device_model: 'Modelo do dispositivo',
    revoke_session: 'Revogar sessão',
    revoke_session_confirmation:
      'Se remover esta sessão, os utilizadores terão de se autenticar novamente.',
  },
  third_party_apps: {
    title: 'Aplicações de terceiros',
    description:
      'Use o Logto como fornecedor de identidade para autorizar aplicações de terceiros. Veja e gira as aplicações às quais este utilizador concedeu acesso.',
    field_name: 'Aplicações de terceiros autorizadas',
    multiple_authorized: 'Este utilizador autorizou várias aplicações e serviços de terceiros.',
    not_authorized:
      'Este utilizador ainda não autorizou quaisquer aplicações ou serviços de terceiros.',
    name_column: 'Nome',
    app_id_column: 'ID da aplicação',
    access_created_at_column: 'Acesso criado em',
    revoke_access_title: 'Revogar acesso?',
    revoke_access_description:
      'Isto irá revogar o acesso da aplicação à conta deste utilizador em todos os dispositivos. O utilizador terá de autorizar novamente para restaurar o acesso. Os tokens de acesso emitidos anteriormente podem permanecer válidos até expirarem.',
    organizations: 'Organizações',
    show_more: 'Mostrar mais {{count}}',
    show_less: 'Mostrar menos',
    disconnect: 'Desligar',
    disconnect_title: 'Desligar {{organization}} de {{app}}?',
    disconnect_description:
      'Será revogado apenas o consentimento de {{user}} para que {{app}} aceda a {{organization}}. A adesão à organização e as restantes autorizações mantêm-se.',
    revoke_all: 'Revogar todo o acesso',
    revoke_all_title: 'Revogar todo o acesso de {{app}}?',
    revoke_all_description:
      'Será revogado o acesso de {{app}} à conta de {{user}} em todos os dispositivos e serão removidos todos os consentimentos de organizações para esta aplicação. {{user}} terá de a autorizar novamente.',
    revoke_organizations_description:
      'Serão removidos todos os consentimentos de organizações guardados por {{user}} para {{app}}: {{organizations}}.',
    token_warning: 'Os tokens de acesso já emitidos podem manter-se válidos até expirarem.',
    retry_title: 'Revogar o acesso restante de {{app}} nos dispositivos?',
    disconnect_failed: 'Não foi possível desligar {{organization}} de {{app}}.',
    clear_failed:
      'Não foi possível remover os consentimentos de organizações. Não foi revogado o acesso em nenhum dispositivo.',
    grants_failed:
      'Não foi possível revogar {{count}} autorização de dispositivo para {{app}}. Tente novamente.',
    grants_failed_other:
      'Não foi possível revogar {{count}} autorizações de dispositivos para {{app}}. Tente novamente.',
    access_changed: 'O acesso mudou. Verifique as permissões atuais antes de as revogar.',
    refresh_failed: 'Não foi possível atualizar a lista de aplicações autorizadas.',
    refresh_list: 'Atualizar lista',
    cleanup_failed:
      'Foi revogada uma autorização de {{app}}, mas a limpeza das sessões ficou incompleta.',
  },
  connections: {
    title: 'Ligação',
    description:
      'O utilizador liga contas de terceiros para login social, SSO empresarial ou acesso a recursos.',
    token_status_column: 'Estado do token',
    token_status: {
      active: 'Ativo',
      expired: 'Expirado',
      inactive: 'Inativo',
      not_applicable: 'Não aplicável',
      available: 'Disponível',
      not_available: 'Indisponível',
    },
  },
};

export default Object.freeze(user_details);
