const connector_details = {
  page_title: 'Detalhes do conector',
  back_to_connectors: 'Voltar para Conectores',
  check_readme: 'Verifique o README',
  settings: 'Configurações gerais',
  settings_description:
    'Integra provedores de terceiros para login social rápido e ligação de contas sociais',
  setting_description_with_token_storage_supported:
    'Integra provedores de terceiros para login social rápido, ligação de contas sociais e acesso à API.',
  email_connector_settings_description:
    'Integre com o seu fornecedor de entrega de e-mail para permitir o registo e login sem palavra-passe para os utilizadores finais.',
  email_sync: {
    label: 'Desativar a sincronização de e-mails',
    description:
      'Ative esta opção para deixar de sincronizar o endereço de e-mail do fornecedor com o perfil do utilizador.',
    tips: {
      'amazon-universal':
        'Amazon não indica se o campo «email» foi verificado. Com a sincronização desativada, o endereço é conservado apenas em «rawData».',
      'azuread-universal':
        'O Microsoft Graph não indica se o atributo «mail» foi verificado. Um administrador do diretório pode definir qualquer endereço. Com a sincronização desativada, o endereço é conservado apenas em «rawData».',
      'dingtalk-web':
        'DingTalk não indica se o campo «email» foi verificado. Com a sincronização desativada, o endereço é conservado apenas em «rawData».',
      'facebook-universal':
        'Facebook não indica se o campo «email» foi verificado. Com a sincronização desativada, o endereço é conservado apenas em «rawData».',
      'feishu-web':
        'O Feishu não indica se o campo «email» foi verificado. Um administrador do inquilino importa o endereço como dado de contacto. Com a sincronização desativada, o endereço é conservado apenas em «rawData».',
      'naver-universal':
        'O Naver não indica se o campo «email» foi verificado. O utilizador pode definir um endereço externo. Com a sincronização desativada, o endereço é conservado apenas em «rawData».',
      'wecom-universal':
        'O WeCom não indica se o campo «email» foi verificado. Um administrador ou a sincronização de contactos pode alterar o endereço. Com a sincronização desativada, o endereço é conservado apenas em «rawData».',
      oauth2:
        'O OAuth 2.0 não define uma forma padrão de indicar se o endereço mapeado para «email» a partir do ponto final de informações do utilizador foi verificado. Com a sincronização desativada, o endereço é conservado apenas em «rawData».',
      saml: 'O SAML não define uma forma padrão de indicar se o atributo associado a «email» no mapeamento do perfil (Profile Mapping) foi verificado. Ao desativar a sincronização, o endereço é excluído do perfil sincronizado.',
    },
  },
  email_sync_warning:
    'A sincronização de e-mails está ativa. O Logto pode associar contas pelo endereço de e-mail. Certifique-se de que o fornecedor verifica se os endereços de e-mail pertencem aos utilizadores.',
  parameter_configuration: 'Configuração de parâmetros',
  test_connection: 'Testar',
  save_error_empty_config: 'Por favor, insira a configuração',
  send: 'Enviar',
  send_error_invalid_format: 'Entrada inválida',
  edit_config_label: 'Introduza o JSON aqui',
  test_email_sender: 'Testar o conector de e-mail',
  test_sms_sender: 'Testar o conector de SMS',
  test_email_placeholder: 'john.doe@example.com',
  test_sms_placeholder: '+351 912 345 678',
  test_message_sent: 'Mensagem de teste enviada',
  test_sender_description:
    'O Logto utiliza o modelo "Genérico" para os testes. Você receberá uma mensagem se o seu conector estiver configurado corretamente.',
  options_change_email: 'Alterar conector de e-mail',
  options_change_sms: 'Alterar conector de SMS',
  connector_deleted: 'O conector foi removido com sucesso',
  type_email: 'Conector de E-mail',
  type_sms: 'Conector de SMS',
  type_social: 'Conector Social',
  in_used_social_deletion_description:
    'Este conector está em uso na sua experiência de início de sessão. Ao excluir, a experiência de início de sessão <name/> será excluída nas configurações da experiência de início de sessão. Você precisará reconfigurá-lo se decidir adicioná-lo de volta.',
  in_used_passwordless_deletion_description:
    'Este {{name}} está em uso na sua experiência de início de sessão. Ao excluir, sua experiência de início de sessão não funcionará corretamente até que você resolva o conflito. Você precisará reconfigurá-lo se decidir adicioná-lo de volta.',
  deletion_description:
    'Você está removendo este conector. Isso não pode ser desfeito, e você precisará reconfigurá-lo se decidir adicioná-lo de volta.',
  logto_email: {
    total_email_sent: 'Total de emails enviados: {{value, number}}',
    total_email_sent_tip:
      'Logto utiliza o SendGrid para e-mail interno seguro e estável. É completamente gratuito para usar. <a>Saiba mais</a>',
    hosted_email_usage: {
      daily: 'Diário <value>{{usage, number}}</value> / {{limit, number}}',
      daily_unlimited: 'Diário <value>{{usage, number}}</value>',
      monthly: 'Mensal <value>{{usage, number}}</value> / {{limit, number}}',
      monthly_unlimited: 'Mensal <value>{{usage, number}}</value>',
      tip: 'Os planos Free e Development incluem limites diários e mensais do serviço de email integrado.',
      email: 'Email integrado',
      count_only: 'Sem custos por excedentes',
      billing_starts:
        'O excedente será cobrado a partir do primeiro ciclo com início em {{date}} ou depois.',
      rate: '{{rate}} por 1.000 emails adicionais',
      overage: 'Excedente: {{cost}}',
      banner: {
        low_balance:
          'A sua quota de emails está quase esgotada. <wallet>Carregue o saldo</wallet> para continuar a enviar.',
        insufficient_balance:
          'O envio de emails integrados foi suspenso. <wallet>Carregue o saldo</wallet> para enviar mais emails.',
        spend_limit:
          'O envio de emails integrados foi suspenso. <wallet>Verifique o limite diário de gastos com emails</wallet>.',
        approaching_both:
          'A sua quota de emails está quase esgotada. <wallet>Carregue o saldo e aumente o limite diário de gastos com emails</wallet> para continuar a enviar quando a quota se esgotar.',
        blocked_by_both:
          'O envio de emails integrados foi suspenso. <wallet>Carregue o saldo e aumente o limite diário de gastos com emails</wallet> para retomar o envio.',
        approaching:
          'Está a aproximar-se do limite de envio do seu serviço de email integrado da Logto. <provider>Ligue o seu próprio fornecedor de e-mail</provider> ou <upgrade>atualize o seu plano</upgrade> para continuar a usar o serviço de email integrado da Logto.',
        reached:
          'Atingiu o limite de envio do seu serviço de email integrado da Logto, o que pode interromper os e-mails de início de sessão. <provider>Ligue o seu próprio fornecedor de e-mail</provider> ou <upgrade>atualize o seu plano</upgrade> para continuar a usar o serviço de email integrado da Logto.',
      },
    },
    email_template_title: 'Modelo de e-mail',
    template_description:
      'O e-mail integrado usa modelos padrão para entrega perfeita de e-mails de verificação. Nenhuma configuração é necessária e você pode personalizar informações básicas da marca.',
    template_description_link_text: 'Ver modelos',
    description_action_text: 'Ver modelos',
    from_email_field: 'De e-mail',
    sender_name_field: 'Nome do remetente',
    sender_name_tip:
      'Personalize o nome do remetente para e-mails. Se deixado em branco, "Verification" será usado como nome padrão.',
    sender_name_placeholder: 'Seu nome do remetente',
    company_information_field: 'Informação da empresa',
    company_information_description:
      'Exiba o nome da sua empresa, endereço ou código postal no rodapé dos e-mails para aumentar a autenticidade.',
    company_information_placeholder: 'Informação básica da empresa',
    email_logo_field: 'Logotipo do e-mail',
    email_logo_tip:
      'Exiba o logotipo da sua marca no topo dos e-mails. Use a mesma imagem para ambos os modos: claro e escuro.',
    urls_not_allowed: 'Os URLs não são permitidos',
    test_notes: 'O Logto utiliza o modelo "Genérico" para os testes.',
  },
  google_one_tap: {
    title: 'Google One Tap',
    description:
      'Google One Tap é uma forma segura e fácil de os utilizadores entrarem no seu site.',
    enable_google_one_tap: 'Ativar Google One Tap',
    enable_google_one_tap_description:
      'Ative o Google One Tap na sua experiência de início de sessão: Permita que os utilizadores se inscrevam ou entrem rapidamente com a conta Google deles se já estiverem ligados no dispositivo.',
    configure_google_one_tap: 'Configurar Google One Tap',
    auto_select: 'Selecionar automaticamente a credencial, se possível',
    close_on_tap_outside: 'Cancelar o prompt se o utilizador clicar/tocar fora',
    itp_support: 'Ativar <a>UX One Tap Melhorado em navegadores ITP</a>',
  },
  sign_in_experience: {
    in_use: 'Ativado para início de sessão',
    not_in_use: 'Desativado para início de sessão',
  },
  email_logs: {
    title: 'Registos de e-mail',
    time: 'Hora',
    recipient: 'Destinatário',
    recipient_placeholder: 'Pesquisar pelo endereço completo do destinatário',
    template_type: 'Tipo de modelo',
    status: 'Estado',
    status_sent: 'Enviado',
    status_failed: 'Falhou',
    language_tag: 'Idioma',
    provider_message_id: 'ID da mensagem do fornecedor',
    previous_page: 'Anterior',
    next_page: 'Seguinte',
  },
};

export default Object.freeze(connector_details);
