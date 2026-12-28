const users = {
  page_title: 'Gestão de utilizadores',
  title: 'Gestão de utilizadores',
  subtitle:
    'Gerencie os utilizadores, incluindo a criação, edição de informações, visualização de logs, recuperações de password e exclusões.',
  create: 'Adicionar usuário',
  create_subtitle: 'Fornecer pelo menos um dos seguintes campos para proceder.',
  error_missing_identifier: 'Tem de fornecer pelo menos um identificador para criar um utilizador.',
  user_name: 'Utilizador',
  application_name: 'Do aplicativo',
  latest_sign_in: 'Último login',
  create_form_username: 'Utilizador',
  create_form_password: 'Palavra-passe',
  create_form_name: 'Nome completo',
  placeholder_name: 'Zé Ninguém',
  placeholder_email: 'zninguem@example.com',
  placeholder_username: 'user123',
  placeholder_phone: '+351 21 234 5678',
  unnamed: 'Sem nome',
  search: 'Procurar por nome, email, telefone ou nome de utilizador',
  check_user_detail: 'Ver detalhes do utilizador',
  placeholder_title: 'Gestão de utilizadores',
  placeholder_description:
    'Cada utilizador tem um perfil contendo todas as informações do utilizador. Consiste em dados básicos, identidades sociais e dados personalizados',
  dev_tenant_data_retention_notice:
    'Nos tenants de desenvolvimento, as contas de utilizador com mais de 90 dias são eliminadas automaticamente. <a>Saber mais</a>',
  retention: {
    unlinked_notice:
      'Nos tenants de desenvolvimento, as contas de utilizador com mais de 90 dias são eliminadas automaticamente. Associe este tenant a um tenant Pro ou Enterprise e depois escolha os utilizadores de teste que pretende manter. <a>Saber mais</a>',
    linked_notice:
      'O Logto Cloud elimina as contas com mais de 90 dias neste tenant de desenvolvimento, exceto as assinaladas para retenção. <a>Saber mais</a>',
    retained: 'Retido',
    counter: '{{total}} de {{limit}} retidos',
    retain: 'Reter utilizador',
    stop: 'Parar de reter',
    stop_title: 'Parar de reter {{name}}?',
    stop_warning:
      'O Logto Cloud eliminará esta conta na próxima limpeza agendada se nessa data tiver mais de 90 dias.',
    limit_reached:
      'Foi atingido o limite de {{limit}} utilizadores. Pare primeiro de reter outro utilizador.',
    saved: 'Utilizador retido.',
    stopped: 'O utilizador já não está retido.',
    unlinked: 'Este inquilino já não está associado a um inquilino de produção.',
  },
};

export default Object.freeze(users);
