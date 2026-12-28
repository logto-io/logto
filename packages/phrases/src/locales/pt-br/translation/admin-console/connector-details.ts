const connector_details = {
  page_title: 'Detalhes do conector',
  back_to_connectors: 'Voltar para Conectores',
  check_readme: 'Visualize o README',
  settings: 'Configurações gerais',
  settings_description:
    'Integre provedores de terceiros para login social rápido e vinculação de contas sociais',
  setting_description_with_token_storage_supported:
    'Integre provedores de terceiros para login social rápido, vinculação de contas sociais e acesso à API.',
  email_connector_settings_description:
    'Integre com o seu provedor de entrega de e-mail para permitir o registro e login sem senha por e-mail para os usuários finais.',
  email_sync: {
    label: 'Desativar a sincronização de e-mails',
    description:
      'Ative esta opção para parar de sincronizar o endereço de e-mail do provedor com o perfil do usuário.',
    tips: {
      'amazon-universal':
        'Amazon não informa se o campo “email” foi verificado. Com a sincronização desativada, o endereço fica apenas em “rawData”.',
      'azuread-universal':
        'O Microsoft Graph não informa se o atributo “mail” foi verificado. Um administrador do diretório pode definir qualquer endereço. Com a sincronização desativada, o endereço fica apenas em “rawData”.',
      'dingtalk-web':
        'DingTalk não informa se o campo “email” foi verificado. Com a sincronização desativada, o endereço fica apenas em “rawData”.',
      'facebook-universal':
        'Facebook não informa se o campo “email” foi verificado. Com a sincronização desativada, o endereço fica apenas em “rawData”.',
      'feishu-web':
        'O Feishu não informa se o campo “email” foi verificado. Um administrador do tenant importa o endereço como dado de contato. Com a sincronização desativada, o endereço fica apenas em “rawData”.',
      'naver-universal':
        'O Naver não informa se o campo “email” foi verificado. O usuário pode definir um endereço externo. Com a sincronização desativada, o endereço fica apenas em “rawData”.',
      'wecom-universal':
        'O WeCom não informa se o campo “email” foi verificado. Um administrador ou a sincronização de contatos pode alterar o endereço. Com a sincronização desativada, o endereço fica apenas em “rawData”.',
      oauth2:
        'O OAuth 2.0 não define uma forma padrão de indicar se o endereço mapeado para “email” a partir do endpoint de informações do usuário foi verificado. Com a sincronização desativada, o endereço fica apenas em “rawData”.',
      saml: 'O SAML não define uma forma padrão de indicar se o atributo associado a “email” no mapeamento de perfil (Profile Mapping) foi verificado. Ao desativar a sincronização, o endereço fica de fora do perfil sincronizado.',
    },
  },
  email_sync_warning:
    'A sincronização de e-mails está ativada. O Logto pode vincular contas pelo endereço de e-mail. Certifique-se de que o provedor verifica se os endereços de e-mail pertencem aos usuários.',
  parameter_configuration: 'Configuração de parâmetros',
  test_connection: 'Testar conexão',
  save_error_empty_config: 'Por favor insira a configuração',
  send: 'Enviar',
  send_error_invalid_format: 'Campo inválido',
  edit_config_label: 'Digite seu json aqui',
  test_email_sender: 'Testar conexão de e-mail',
  test_sms_sender: 'Testar conexão SMS',
  test_email_placeholder: 'john.doe@example.com',
  test_sms_placeholder: '+55 11 9 1234-5678',
  test_message_sent: 'Mensagem de teste enviada',
  test_sender_description:
    'O Logto utiliza o modelo "Generic" para testes. Você receberá uma mensagem se o seu conector estiver configurado corretamente.',
  options_change_email: 'Alterar conector de e-mail',
  options_change_sms: 'Alterar conector de SMS',
  connector_deleted: 'O conector foi excluído com sucesso',
  type_email: 'Conector de e-mail',
  type_sms: 'Conector de SMS',
  type_social: 'Conector social',
  in_used_social_deletion_description:
    'Este conector está em uso em sua experiência de login. Ao excluí-lo, a experiência de login <name/> será excluída nas configurações de experiência de login. Você precisará reconfigurá-lo se decidir adicioná-lo novamente.',
  in_used_passwordless_deletion_description:
    'Este {{name}} está em uso em sua experiência de login. Ao excluí-lo, sua experiência de login não funcionará corretamente até que você resolva o conflito. Você precisará reconfigurá-lo se decidir adicioná-lo novamente.',
  deletion_description:
    'Você está removendo este conector. Isso não pode ser desfeito e você precisará reconfigurá-lo se decidir adicioná-lo novamente.',
  logto_email: {
    total_email_sent: 'Total de e-mails enviados: {{value, number}}',
    total_email_sent_tip:
      'Logto utiliza SendGrid para envio seguro e estável de e-mails integrados. É completamente gratuito para uso. <a>Saiba mais</a>',
    hosted_email_usage: {
      daily: 'Diário <value>{{usage, number}}</value> / {{limit, number}}',
      daily_unlimited: 'Diário <value>{{usage, number}}</value>',
      monthly: 'Mensal <value>{{usage, number}}</value> / {{limit, number}}',
      monthly_unlimited: 'Mensal <value>{{usage, number}}</value>',
      tip: 'Os planos Free e Development incluem limites diários e mensais do serviço de e-mail integrado.',
      email: 'E-mail integrado',
      count_only: 'Sem cobrança por excedentes',
      billing_starts:
        'O excedente será cobrado a partir do primeiro ciclo iniciado em {{date}} ou depois.',
      rate: '{{rate}} por 1.000 e-mails extras',
      overage: 'Excedente: {{cost}}',
      banner: {
        low_balance:
          'Sua cota de e-mails está acabando. <wallet>Recarregue seu saldo</wallet> para continuar enviando.',
        insufficient_balance:
          'O envio de e-mails integrados foi suspenso. <wallet>Recarregue seu saldo</wallet> para enviar mais e-mails.',
        spend_limit:
          'O envio de e-mails integrados foi suspenso. <wallet>Confira o limite diário de gastos com e-mails</wallet>.',
        approaching_both:
          'Sua cota de e-mails está acabando. <wallet>Recarregue seu saldo e aumente o limite diário de gastos com e-mails</wallet> para continuar enviando quando a cota acabar.',
        blocked_by_both:
          'O envio de e-mails integrados foi suspenso. <wallet>Recarregue seu saldo e aumente o limite diário de gastos com e-mails</wallet> para retomar o envio.',
        approaching:
          'Você está se aproximando do limite de envio do seu serviço de e-mail integrado da Logto. <provider>Conecte seu próprio provedor de e-mail</provider> ou <upgrade>atualize seu plano</upgrade> para continuar usando o serviço de e-mail integrado da Logto.',
        reached:
          'Você atingiu o limite de envio do seu serviço de e-mail integrado da Logto, o que pode interromper os e-mails de login. <provider>Conecte seu próprio provedor de e-mail</provider> ou <upgrade>atualize seu plano</upgrade> para continuar usando o serviço de e-mail integrado da Logto.',
      },
    },
    email_template_title: 'Modelo de e-mail',
    template_description:
      'O e-mail integrado usa modelos padrão para entrega perfeita de e-mails de verificação. Nenhuma configuração é necessária e você pode personalizar informações básicas da marca.',
    template_description_link_text: 'Visualizar modelos',
    description_action_text: 'Ver modelos',
    from_email_field: 'E-mail do remetente',
    sender_name_field: 'Nome do remetente',
    sender_name_tip:
      'Personalize o nome do remetente para e-mails. Se deixado em branco, "Verification" será usado como nome padrão.',
    sender_name_placeholder: 'Seu nome de remetente',
    company_information_field: 'Informações da empresa',
    company_information_description:
      'Exiba o nome da sua empresa, endereço ou código postal no final dos e-mails para melhorar a autenticidade.',
    company_information_placeholder: 'Informações básicas da sua empresa',
    email_logo_field: 'Logo do email',
    email_logo_tip:
      'Exiba a logo da sua marca no topo dos e-mails. Use a mesma imagem para ambos os modos claro e escuro.',
    urls_not_allowed: 'URLs não permitidas',
    test_notes: 'Logto utiliza o modelo "Genérico" para testes.',
  },
  google_one_tap: {
    title: 'Google One Tap',
    description:
      'Google One Tap é uma maneira segura e fácil para os usuários se conectarem ao seu site.',
    enable_google_one_tap: 'Ativar Google One Tap',
    enable_google_one_tap_description:
      'Ative o Google One Tap na sua experiência de login: Permita que os usuários se inscrevam ou conectem rapidamente com a conta Google deles, se eles já estiverem logados em seus dispositivos.',
    configure_google_one_tap: 'Configurar Google One Tap',
    auto_select: 'Selecionar credencial automaticamente se possível',
    close_on_tap_outside: 'Cancelar o prompt se o usuário clicar/tocar fora',
    itp_support: 'Ativar <a>UX Melhorado do One Tap em navegadores ITP</a>',
  },
  sign_in_experience: {
    in_use: 'Habilitado para login',
    not_in_use: 'Desabilitado para login',
  },
  email_logs: {
    title: 'Logs de e-mail',
    time: 'Hora',
    recipient: 'Destinatário',
    recipient_placeholder: 'Pesquisar pelo endereço completo do destinatário',
    template_type: 'Tipo de modelo',
    status: 'Status',
    status_sent: 'Enviado',
    status_failed: 'Falhou',
    language_tag: 'Idioma',
    provider_message_id: 'ID da mensagem do provedor',
    previous_page: 'Anterior',
    next_page: 'Próxima',
  },
};

export default Object.freeze(connector_details);
