const users = {
  page_title: 'Gerenciamento de usuários',
  title: 'Gerenciamento de usuários',
  subtitle:
    'Gerenciar identidades de usuários, visualização de logs de usuários, redefinições de senha e exclusão de usuários.',
  create: 'Adicionar usuário',
  create_subtitle: 'Fornecer pelo menos um dos seguintes campos para prosseguir.',
  error_missing_identifier: 'Você deve fornecer pelo menos um identificador para criar um usuário.',
  user_name: 'Nome de usuário',
  application_name: 'Aplicativo',
  latest_sign_in: 'Último login',
  create_form_username: 'Nome de usuário',
  create_form_password: 'Senha',
  create_form_name: 'Nome completo',
  placeholder_name: 'João da Silva',
  placeholder_email: 'jsilva@example.com',
  placeholder_username: 'user123',
  placeholder_phone: '+55 (11) 1234-5678',
  unnamed: 'Sem nome',
  search: 'Busca por nome, e-mail, telefone ou nome de usuário',
  check_user_detail: 'Detalhes do usuário',
  placeholder_title: 'Gerenciamento de usuários',
  placeholder_description:
    'Cada usuário possui um perfil contendo todas as informações do usuário. Ele é composto por dados básicos, identidades sociais e dados personalizados.',
  dev_tenant_data_retention_notice:
    'Em tenants de desenvolvimento, contas de usuário com mais de 90 dias são excluídas automaticamente. <a>Saiba mais</a>',
  retention: {
    unlinked_notice:
      'Em tenants de desenvolvimento, contas de usuário com mais de 90 dias são excluídas automaticamente. Vincule este tenant a um tenant Pro ou Enterprise e depois escolha quais usuários de teste manter. <a>Saiba mais</a>',
    linked_notice:
      'O Logto Cloud exclui as contas com mais de 90 dias neste tenant de desenvolvimento, exceto as marcadas para retenção. <a>Saiba mais</a>',
    retained: 'Retido',
    counter: '{{total}} de {{limit}} retidos',
    retain: 'Reter usuário',
    stop: 'Parar de reter',
    stop_title: 'Parar de reter {{name}}?',
    stop_warning:
      'O Logto Cloud excluirá esta conta na próxima limpeza agendada se ela tiver mais de 90 dias nessa data.',
    limit_reached:
      'O limite de {{limit}} usuários foi atingido. Pare de reter outro usuário primeiro.',
    saved: 'Usuário retido.',
    stopped: 'O usuário não está mais retido.',
    unlinked: 'Este locatário não está mais vinculado a um locatário de produção.',
  },
};

export default Object.freeze(users);
