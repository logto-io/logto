const user_details = {
  page_title: 'Detalhes do usuário',
  back_to_users: 'Voltar para gerenciamento de usuários',
  created_title: 'Este usuário foi criado com sucesso',
  created_guide: 'Aqui está a informação para ajudar o usuário com o processo de login.',
  created_email: 'Endereço de e-mail:',
  created_phone: 'Número de telefone:',
  created_username: 'Nome de usuário:',
  created_password: 'Senha:',
  menu_delete: 'Excluir',
  delete_description: 'Essa ação não pode ser desfeita. Isso excluirá permanentemente o usuário.',
  deleted: 'O usuário foi excluído com sucesso',
  reset_password: {
    reset_title: 'Tem certeza de que deseja redefinir a senha?',
    generate_title: 'Tem certeza de que deseja gerar uma senha?',
    content: 'Essa ação não pode ser desfeita. Isso redefinirá as informações de login do usuário.',
    reset_complete: 'Este usuário foi redefinido',
    generate_complete: 'A senha foi gerada',
    new_password: 'Nova senha:',
    password: 'Senha:',
  },
  expire_password: {
    button: 'Expirar',
    title: 'Tem certeza de que deseja expirar esta senha?',
    content:
      'O usuário será solicitado a redefinir sua senha no próximo login. Esta ação não pode ser desfeita.',
    success: 'A senha do usuário foi marcada como expirada.',
    not_enabled_tooltip: 'A política de expiração de senha não está ativada.',
  },
  tab_settings: 'Configurações',
  tab_roles: 'Papéis de usuário',
  tab_logs: 'Registros',
  tab_organizations: 'Organizações',
  authentication: 'Autenticação',
  authentication_description:
    'Cada usuário tem um perfil contendo todas as informações do usuário. Consiste em dados básicos, identidades sociais e dados personalizados.',
  user_profile: 'Perfil do usuário',
  field_email: 'Endereço de e-mail',
  field_phone: 'Número de telefone',
  field_username: 'Nome de usuário',
  field_password: 'Senha',
  field_name: 'Nome',
  field_avatar: 'URL da imagem do avatar',
  field_avatar_placeholder: 'https://your.cdn.domain/avatar.png',
  field_custom_data: 'Dados personalizados',
  field_custom_data_tip:
    'Informações adicionais do usuário não listadas nas propriedades de usuário predefinidas, como cor e idioma preferidos do usuário.',
  field_profile: 'Perfil',
  field_profile_tip:
    'Declarações OpenID Connect padrão adicionais que não estão incluídas nas propriedades do usuário. Observe que todas as propriedades desconhecidas serão removidas. Por favor, consulte a <a>referência das propriedades de perfil</a> para mais informações.',
  field_connectors: 'Conectores de login sociais',
  field_sso_connectors: 'Conexões empresariais',
  custom_data_invalid: 'Os dados personalizados devem ser um objeto JSON válido',
  profile_invalid: 'O perfil deve ser um objeto JSON válido',
  password_already_set: 'Senha já definida',
  no_password_set: 'Nenhuma senha definida',
  connectors: {
    connectors: 'Conectores',
    user_id: 'ID do usuário',
    remove: 'Remover',
    connected: 'Este usuário está conectado com vários conectores sociais.',
    not_connected: 'O usuário não está conectado a nenhum conector social',
    deletion_confirmation:
      'Você está removendo a identidade existente <name/>. Tem certeza de que deseja continuar?',
  },
  sso_connectors: {
    connectors: 'Conectores',
    enterprise_id: 'ID da empresa',
    connected:
      'Este usuário está conectado a vários fornecedores de identidade empresarial para Entrada Única.',
    not_connected:
      'O usuário não está conectado a nenhum provedor de identidade empresarial para Entrada Única.',
  },
  mfa: {
    field_name: 'Autenticação de dois fatores',
    require_mfa: 'Exigir configuração de MFA',
    require_mfa_description:
      'Este usuário deve configurar pelo menos um fator de MFA antes de concluir o login. Ele não pode pular a configuração.',
    field_description: 'Este usuário habilitou fatores de autenticação de 2 etapas.',
    name_column: 'Autenticação de dois fatores',
    implicit_factor_tip:
      'Este usuário tem um e-mail ou número de telefone verificado, então ele conta para a verificação em 2 etapas sem ter sido configurado. Para contar apenas usuários que a configuraram, altere "Verificação em 2 etapas por e-mail/SMS" na página de autenticação multifator.',
    not_counted_factor_tip:
      'Este fator não conta para a verificação em 2 etapas, porque o usuário não tem um e-mail ou número de telefone principal correspondente, ou o fator está desativado na página de autenticação multifator. Você pode removê-lo.',
    field_description_empty: 'Este usuário não habilitou fatores de autenticação em duas etapas.',
    deletion_confirmation:
      'Você está removendo o existente <name/> para a verificação em duas etapas. Tem certeza de que deseja continuar?',
  },
  passkey: {
    field_name: 'Chaves de acesso',
    field_description_empty: 'Este usuário não habilitou o login com chave de acesso.',
    deletion_confirmation:
      'Você está removendo a chave de acesso existente <name/> para login. Tem certeza de que deseja continuar?',
  },
  suspended: 'Suspenso',
  suspend_user: 'Suspender usuário',
  suspend_user_reminder:
    'Tem certeza de que deseja suspender este usuário? O usuário não poderá entrar em seu aplicativo e não poderá obter um novo token de acesso após a expiração do atual. Além disso, qualquer solicitação de API feita por este usuário falhará.',
  suspend_action: 'Suspender',
  user_suspended: 'O usuário foi suspenso',
  reactivate_user: 'Reativar usuário',
  reactivate_user_reminder:
    'Tem certeza de que deseja reativar este usuário? Fazendo isso permitirá quaisquer tentativas de login para este usuário.',
  reactivate_action: 'Reativar',
  user_reactivated: 'O usuário foi reativado',
  unlock_user: 'Desbloquear usuário',
  unlock_user_reminder:
    'Tem certeza de que deseja desbloquear este usuário? Isso limpará todos os bloqueios causados por tentativas de login e verificação de segurança malsucedidas. Desbloqueie manualmente apenas se tiver confirmado a identidade do usuário e garantido que não houve tentativas de acesso não autorizadas.',
  unlock_action: 'Desbloquear',
  user_unlocked: 'O usuário foi desbloqueado.',
  roles: {
    name_column: 'Papel de usuário',
    description_column: 'Descrição',
    assign_button: 'Atribuir papéis',
    delete_description:
      'Esta ação removerá esta função deste usuário. A função em si ainda existirá, mas não estará mais associada a este usuário.',
    deleted: '{{name}} foi removido com sucesso deste usuário.',
    assign_title: 'Atribuir papéis a {{name}}',
    assign_subtitle:
      'Encontre papéis de usuário apropriados buscando pelo nome, descrição ou ID do papel.',
    assign_role_field: 'Atribuir funções',
    role_search_placeholder: 'Pesquisar por nome de função',
    added_text: '{{value, number}} adicionado(s)',
    assigned_user_count: '{{value, number}} usuários',
    confirm_assign: 'Atribuir papéis',
    role_assigned: 'Função(ões) atribuída(s) com sucesso',
    search: 'Pesquisar por nome de função, descrição ou ID',
    empty: 'Nenhuma função disponível',
  },
  warning_no_sign_in_identifier:
    'O usuário precisa ter pelo menos um dos identificadores de login (nome de usuário, e-mail, número de telefone ou social) para fazer login. Tem certeza de que deseja continuar?',
  personal_access_tokens: {
    title: 'Token de acesso pessoal',
    title_other: 'Tokens de acesso pessoal',
    title_short: 'token',
    empty: 'O usuário não tem nenhum token de acesso pessoal.',
    create: 'Criar novo token',
    tip: 'Tokens de acesso pessoal (PATs) fornecem uma maneira segura para usuários gerarem tokens de acesso sem usar suas credenciais e login interativo. Isso é útil para CI/CD, scripts ou aplicativos que precisam acessar recursos programaticamente.',
    value: 'Valor',
    created_at: 'Criado em',
    expires_at: 'Expira em',
    never: 'Nunca',
    create_new_token: 'Criar novo token',
    delete_confirmation:
      'Esta ação não pode ser desfeita. Tem certeza de que deseja excluir este token?',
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
      'Gerencie as sessões mantidas pelo Logto Authorization Server. Revogar uma sessão do Logto aqui impede consentimento automático em solicitações futuras de autorização.',
    field_name: 'Sessões',
    multiple_signed_in: 'Este usuário fez login em vários dispositivos ou navegadores.',
    not_found:
      'Nenhuma sessão ativa do Logto encontrada. O usuário não está atualmente conectado em nenhum dispositivo.',
    name_column: 'Nome',
    session_id_column: 'ID da sessão',
    location_column: 'Localização',
    browser_on_os: '{{browser}} no {{os}}',
    user: 'Usuário',
    applications: 'Aplicativos',
    signed_in_at: 'Último login',
    ip: 'IP',
    browser_name: 'Nome do navegador',
    os_name: 'Nome do sistema operacional',
    device_model: 'Modelo do dispositivo',
    revoke_session: 'Revogar sessão',
    revoke_session_confirmation:
      'Se você remover esta sessão, os usuários serão forçados a se autenticar novamente.',
  },
  third_party_apps: {
    title: 'Aplicativos de terceiros',
    description:
      'Use o Logto como provedor de identidade para autorizar aplicativos de terceiros. Visualize e gerencie os aplicativos aos quais este usuário concedeu acesso.',
    field_name: 'Aplicativos de terceiros autorizados',
    multiple_authorized: 'Este usuário autorizou vários aplicativos e serviços de terceiros.',
    not_authorized: 'Este usuário ainda não autorizou nenhum aplicativo ou serviço de terceiros.',
    name_column: 'Nome',
    app_id_column: 'ID do aplicativo',
    access_created_at_column: 'Acesso criado em',
    revoke_access_title: 'Revogar acesso?',
    revoke_access_description:
      'Isso revogará o acesso do aplicativo à conta deste usuário em todos os dispositivos. O usuário precisará autorizar novamente para restaurar o acesso. Os tokens de acesso emitidos anteriormente podem permanecer válidos até expirarem.',
    organizations: 'Organizações',
    show_more: 'Mostrar mais {{count}}',
    show_less: 'Mostrar menos',
    disconnect: 'Desconectar',
    disconnect_title: 'Desconectar {{organization}} de {{app}}?',
    disconnect_description:
      'Isso revoga apenas o consentimento de {{user}} para que {{app}} acesse {{organization}}. O vínculo com a organização e as outras autorizações não serão alterados.',
    revoke_all: 'Revogar todo o acesso',
    revoke_all_title: 'Revogar todo o acesso de {{app}}?',
    revoke_all_description:
      'Isso revoga o acesso de {{app}} à conta de {{user}} em todos os dispositivos e remove todos os consentimentos de organizações para este aplicativo. {{user}} precisará autorizá-lo novamente.',
    revoke_organizations_description:
      'Isso remove todos os consentimentos de organizações salvos por {{user}} para {{app}}: {{organizations}}.',
    token_warning: 'Os tokens de acesso já emitidos podem continuar válidos até expirarem.',
    retry_title: 'Revogar o acesso restante de {{app}} nos dispositivos?',
    disconnect_failed: 'Não foi possível desconectar {{organization}} de {{app}}.',
    clear_failed:
      'Não foi possível remover os consentimentos de organizações. Nenhum acesso foi revogado nos dispositivos.',
    grants_failed:
      'Não foi possível revogar {{count}} autorização de dispositivo para {{app}}. Tente novamente.',
    grants_failed_other:
      'Não foi possível revogar {{count}} autorizações de dispositivos para {{app}}. Tente novamente.',
    access_changed: 'O acesso mudou. Confira as permissões atuais antes de revogá-las.',
    refresh_failed: 'Não foi possível atualizar a lista de aplicativos autorizados.',
    refresh_list: 'Atualizar lista',
    cleanup_failed:
      'Uma autorização de {{app}} foi revogada, mas a limpeza das sessões ficou incompleta.',
  },
  connections: {
    title: 'Conexão',
    description:
      'O usuário vincula contas de terceiros para login social, SSO empresarial ou acesso a recursos.',
    token_status_column: 'Status do token',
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
