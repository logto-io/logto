const connectors = {
  page_title: 'Conectores',
  title: 'Conectores',
  subtitle: 'Configure conectores para habilitar a experiência de login social e sem senha',
  create: 'Adicionar conector social',
  config_sie_notice:
    'Você configurou os conectores. Certifique-se de configurá-lo em <a>{{link}}</a>.',
  config_sie_link_text: 'experiência de login',
  tab_email_sms: 'Conectores de E-mail e SMS',
  tab_social: 'Conectores sociais',
  connector_name: 'Nome do conector',
  demo_tip:
    'O número máximo de mensagens permitidas para este conector de demonstração é limitado a 100 e não é recomendado para implantação em um ambiente de produção.',
  social_demo_tip:
    'O conector de demonstração é projetado exclusivamente para fins de demonstração e não é recomendado para implantação em um ambiente de produção.',
  connector_type: 'Tipo',
  placeholder_title: 'Conector social',
  placeholder_description:
    'Logto tem fornecido muitos conectores de login social amplamente utilizados enquanto você pode criar o seu próprio com padrões padrão.',
  save_and_done: 'Salvar e completar',
  sms: {
    setup:
      'Envie códigos de verificação por SMS usando o serviço integrado do Logto ou um provedor externo. <a>Saiba mais</a>',
    external_setup:
      'Conecte um provedor de SMS para enviar códigos de verificação. <a>Saiba mais</a>',
    charge:
      'Este teste envia um SMS real. Descontamos o valor dos seus créditos pré-pagos assim que o provedor aceita a mensagem, mesmo que a entrega falhe depois. A taxa do Twilio Verify é reembolsada depois, porque os códigos de teste nunca são verificados.',
    rate: '{{country}} · {{price}} por SMS',
    accepted: 'Aceito pelo provedor',
    test_success: 'Confira se o SMS de teste chegou ao seu celular.',
    test_rejected:
      'O SMS de teste foi recusado. Confira o número de telefone ou tente novamente mais tarde.',
    paused: 'O envio de SMS está pausado porque seu limite diário é de $0.',
    limit:
      'O orçamento restante de hoje não cobre o custo deste SMS. O gasto diário é zerado às 00:00 UTC.',
    balance: 'Seu saldo pré-pago não cobre o custo deste SMS.',
    disabled: 'O envio de SMS não está habilitado para este país: {{country}}.',
    unsaved:
      'Salve ou descarte as alterações deste país antes de enviar um SMS de teste: {{country}}.',
    unsupported: 'Não há suporte para o envio de SMS para este país: {{country}}.',
    plan: 'O serviço de SMS integrado requer o plano Pro ou Enterprise.',
    admin: 'Peça a um administrador do inquilino que altere essa configuração.',
    edit_limit: 'Editar limite',
    enable: 'Habilitar país',
    coverage: 'Ver países com suporte',
    verification_limits:
      'Os códigos de verificação têm validade de {{duration}}, com no máximo {{attempts}} tentativas.',
  },
  type: {
    email: 'Conector de e-mail',
    sms: 'Conector de SMS',
    social: 'Conector social',
  },
  setup_title: {
    email: 'Configurar conector de e-mail',
    sms: 'Configurar conector SMS',
    social: 'Adicionar conector social',
  },
  guide: {
    subtitle: 'Um guia passo a passo para configurar seu conector',
    general_setting: 'Configurações gerais',
    parameter_configuration: 'Configuração de parâmetros',
    test_connection: 'Teste de conexão',
    name: 'Nome do botão de login social',
    name_placeholder: 'Insira o nome do botão de login social',
    name_tip: 'O nome do botão do conector será exibido como "Continuar com {{Nome do Conector}}".',
    connector_logo: 'Logotipo do conector',
    connector_logo_tip: 'O logotipo será exibido no botão de login do conector.',
    target: 'Nome do fornecedor de identidade',
    target_placeholder: 'Insira o nome do fornecedor de identidade do conector',
    target_tip:
      'O valor de "Nome do fornecedor de identidade" pode ser uma string de identificador exclusiva para distinguir suas identidades sociais.',
    target_tip_standard:
      'O valor de "Nome do fornecedor de identidade" pode ser uma string de identificador exclusiva para distinguir suas identidades sociais. Essa configuração não pode ser alterada após a criação do conector.',
    target_tooltip:
      '"Target" nos conectores sociais Logto refere-se à "origem" de suas identidades sociais. No design do Logto, não aceitamos o mesmo "target" de uma plataforma específica para evitar conflitos. Você deve tomar muito cuidado antes de adicionar um conector, pois NÃO PODE mudar seu valor depois de criá-lo. <a>Saiba mais</a>',
    target_conflict:
      'O nome de IdP inserido corresponde ao <span>nome</span> existente. Usar o mesmo nome do IDP pode causar comportamento inesperado ao entrar onde os usuários podem acessar a mesma conta por meio de dois conectores diferentes.',
    target_conflict_line2:
      'Se você deseja substituir o conector atual pelo mesmo fornecedor de identidade e permitir que usuários antigos façam login sem se registrar novamente, exclua o conector <span>nome</span> e crie um novo com o mesmo "Nome do fornecedor de identidade".',
    target_conflict_line3:
      'Se você deseja se conectar a um provedor de identidade diferente, modifique o "Nome do fornecedor de identidade" e prossiga.',
    config: 'Digite seu JSON aqui',
    sync_profile: 'Sincronizar informações de perfil',
    sync_profile_only_at_sign_up: 'Sincronizar apenas no registro',
    sync_profile_each_sign_in: 'Sempre sincronizar a cada login',
    sync_profile_tip:
      'Sincronize o perfil básico do provedor social, como os nomes dos usuários e seus avatares.',
    skip_mfa: {
      title: 'Pular MFA',
      description:
        'Pule a verificação e o cadastro padrão da MFA neste conector. Os requisitos explícitos do usuário ou da organização, o MFA adaptativo e a MFA solicitada pelo aplicativo continuam valendo.',
    },
    enable_token_storage: {
      title: 'Armazenar tokens para acesso persistente a APIs',
      description:
        'Armazene tokens de acesso e atualização no Cofre Secreto. Permite chamadas de API automáticas sem consentimento repetido do usuário. Exemplo: permita que seu Agente de IA adicione eventos ao Google Agenda com autorização persistente. <a>Saiba como chamar APIs de terceiros</a>',
    },
    callback_uri: 'URI de redirecionamento (URI de retorno)',
    callback_uri_description:
      'As URIs de redirecionamento são para onde os usuários são enviados após a autorização social. Adicione todas as URIs exibidas à configuração do seu IdP.',
    callback_uri_custom_domain_description:
      'Se você usa vários <a>domínios personalizados</a> no Logto, lembre-se de adicionar todas as URIs de callback correspondentes ao seu IdP para que o login social funcione em cada domínio.\n\nO domínio padrão do Logto (*.logto.app) é sempre válido; inclua-o apenas se também quiser oferecer suporte a logins nesse domínio.',
    acs_url: 'URL do serviço de consumo de afirmações',
  },
  platform: {
    universal: 'Universal',
    web: 'Web',
    native: 'Nativo',
  },
  add_multi_platform: 'suporta várias plataformas, selecione uma plataforma para continuar',
  drawer_title: 'Guia do Conector',
  drawer_subtitle: 'Siga as instruções para integrar seu conector',
  unknown: 'Conector desconhecido',
  standard_connectors: 'Conectores padrão',
  create_form: {
    third_party_connectors:
      'Integre provedores terceirizados para login social rápido, vinculação de contas sociais e acesso a APIs. <a>Saiba mais</a>',
    email_connector_upsell: {
      title: 'Serviço de e-mail integrado do Logto',
      description:
        'Entrega de e-mails sem configuração. Envie códigos de verificação e magic links imediatamente.',
    },
    standard_connectors: 'Ou você pode personalizar seu conector social por um protocolo padrão.',
  },
};

export default Object.freeze(connectors);
