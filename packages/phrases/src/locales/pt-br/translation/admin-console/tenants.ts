const tenants = {
  title: 'Configurações',
  description: 'Gerencie eficientemente as configurações do locatário e personalize seu domínio.',
  oss_description:
    'Altere as configurações da sua conta e gerencie suas informações pessoais aqui para garantir a segurança da sua conta.',
  tabs: {
    settings: 'Configurações',
    members: 'Membros',
    domains: 'Domínios',
    oidc_configs: 'Configurações de OIDC',
    subscription: 'Plano e faturamento',
    billing_history: 'Histórico de faturamento',
    license: 'Licença',
  },
  messaging: {
    title: 'Créditos de mensagens',
    sms_today: 'SMS de hoje',
    last_top_up: 'Última recarga',
    edit_limit: 'Editar limite',
    ready: 'Pronto',
    paused: 'Envio de SMS pausado. Seu limite diário é de US$ 0.',
    limit_reached: 'Limite diário de SMS atingido.',
    limit_too_low:
      'Seu limite diário não cobre um SMS de {{price}}. Defina-o em pelo menos {{minimum}}.',
    reset: 'Redefinido às {{time}}',
    available_today: '{{amount}} disponíveis hoje',
    balance_only: 'Você só pode gastar o saldo disponível.',
    balance: 'Saldo da carteira',
    balance_description:
      'Créditos pré-pagos para o serviço de SMS integrado. Os créditos pagos não expiram.',
    top_up: 'Recarregar',
    amount: 'Créditos a adicionar (USD)',
    checkout: 'Continuar para o pagamento',
    amount_error: 'Insira um valor entre {{min}} e {{max}}, com até duas casas decimais.',
    checkout_pending:
      'O pagamento ainda pode estar sendo processado. Seu saldo será atualizado quando o pagamento for confirmado.',
    spend_limits: 'Limites diários de gastos',
    spend_limits_description:
      'Cada limite é redefinido à meia-noite UTC e interrompe apenas o seu próprio canal.',
    sms_limit: 'Limite diário de SMS (USD)',
    email_limit: 'Limite diário de excedentes de e-mail (USD)',
    unlimited: 'Sem limite',
    spent_today: 'Gasto hoje: {{amount}}',
    limit_error: 'Insira um valor não negativo com até duas casas decimais.',
    countries: 'Países permitidos para SMS',
    countries_description:
      'Você só pode enviar SMS para os países selecionados. A cada SMS aceito para envio, você paga a taxa do Twilio Verify e o custo de entrega da operadora, sem acréscimo. Se um código não for verificado, a taxa do Twilio Verify será reembolsada. O custo de entrega da operadora não é reembolsável.',
    country: 'País ou região',
    rate: 'Tarifa (USD)',
    unsupported: 'Não suportado',
    view_pricing: 'Ver países disponíveis e preços',
    pricing: 'Cobertura e preços de SMS',
    pricing_description:
      'Os planos Pro e Enterprise permitem enviar SMS. A cada SMS aceito para envio, você paga a taxa do Twilio Verify e o custo de entrega da operadora, sem acréscimo. Se um código não for verificado, a taxa do Twilio Verify será reembolsada. Ative os destinos após a configuração.',
    minimum_top_up: 'Recarga mínima: {{minimum}}.',
    search_countries: 'Buscar por país, região ou código telefônico',
    enabled_count: 'Ativados: {{total}}',
    enabled_count_unsaved: 'Ativados: {{total}} (não salvo)',
    no_matching_country: 'Nenhum país ou região correspondente',
    no_longer_supported:
      '{{country}} não está mais disponível. Remova esse destino antes de salvar.',
    no_countries: 'Habilite pelo menos um país antes de enviar SMS.',
    empty_balance: 'Sua carteira está vazia. Recarregue para enviar SMS.',
    low_balance:
      'Seu saldo está abaixo de $5. Recarregue para evitar interrupções no envio de SMS.',
    manage: 'Gerenciar mensagens',
    history: 'Histórico de recargas',
    credited: 'Créditos adicionados',
    invoice: 'Ver fatura',
    logs: 'Logs de entrega',
    cost: 'Custo (USD)',
    error: 'Erro',
    upsell_title: 'Logto SMS Service',
    upsell_description:
      'Envie SMS de verificação sem configurar um provedor. Disponível nos planos Pro e Enterprise com créditos pré-pagos.',
  },
  license: {
    purchase_title: 'PLANOS SELF-HOSTED',
    purchase_description:
      'Os planos Pro e Empresa self-hosted liberam recursos pagos na sua própria instância, como ocultar a marca Logto, usar sua própria interface, colaboração no console e aplicações SAML ilimitadas. Compre um plano para receber sua chave de licença.',
    buy_license_button: 'Comprar uma licença',
    install_title: 'INSTALAR LICENÇA',
    install_description:
      'Cole a chave de licença que você recebeu ao comprar um plano self-hosted.',
    install_button: 'Instalar licença',
    key_field: 'Chave de licença',
    key_field_cloud_description:
      'A chave é verificada na sua instância e enviada à Logto quando a licença é atualizada. Obtenha uma nova chave no Logto Cloud se a sua expirou.',
    key_placeholder: 'Cole sua chave de licença aqui',
    installed_toast: 'Licença instalada com sucesso.',
    details_title: 'LICENÇA',
    details_description: 'A licença instalada nesta instância e o que ela concede.',
    plan_field: 'Plano',
    environment_field: 'Ambiente',
    environment_production: 'Produção',
    environment_non_production: 'Não produção',
    expires_at_field: 'Expira em',
    installed_at_field: 'Instalada em',
    last_refreshed_at_field: 'Última atualização em',
    grace_ends_at_field: 'O período de tolerância termina em',
    refresh_expired_description:
      'A chave de licença expirou em {{expiresAt}}. Os recursos licenciados continuam disponíveis até {{graceEndsAt}} enquanto o Logto tenta atualizá-la.',
    refresh_refused_description:
      'A atualização da licença foi recusada porque a licença está {{reason}}. Os recursos licenciados continuam disponíveis até {{graceEndsAt}}.',
    refusal_reason_canceled: 'cancelada',
    refusal_reason_unpaid: 'não paga',
    refusal_reason_expired: 'expirada',
    refusal_reason_revoked: 'revogada',
    refusal_reason_unknown: 'indisponível',
    grace_expired_cloud_description:
      'O período de tolerância da licença terminou em {{graceEndsAt}}. Esta implantação voltou aos padrões do OSS. Obtenha uma nova chave de licença no Logto Cloud e instale-a novamente.',
    get_fresh_key_button: 'Obter uma nova chave de licença',
    replace_button: 'Substituir licença',
    usage_banner_description:
      'Esta implantação ultrapassa os limites de uso do seu plano auto-hospedado:',
    usage_banner_metric: '{{metric}}: {{value}} (limite {{limit}})',
    usage_banner_action:
      'Entre em contato conosco em até 30 dias para fazer upgrade do plano ou reduzir o uso.',
    usage_metric_mau: 'Usuários ativos mensais',
    usage_metric_access_tokens: 'Tokens de acesso mensais',
    usage_metric_production_deployments: 'Implantações de produção',
    build_integrity_field: 'Compilação',
    build_integrity_official: 'Oficial',
    build_integrity_unofficial: 'Não oficial',
    build_integrity_modified: 'Modificada',
    build_integrity_unofficial_description:
      'Esta implantação não está executando uma compilação oficial do Logto. O suporte do Logto pode não conseguir ajudar com problemas causados por código modificado. Não é permitido adulterar a verificação de licença nos Termos de Assinatura Auto-Hospedada.',
    build_integrity_modified_description:
      'Alguns arquivos desta compilação do Logto foram modificados. O suporte do Logto pode não conseguir ajudar com problemas causados por código modificado. Não é permitido adulterar a verificação de licença nos Termos de Assinatura Auto-Hospedada.',
    build_integrity_terms_action: 'Ver termos',
  },
  members: {
    card_title: 'Gerencie tenants com mais segurança usando o Logto Cloud',
    card_description:
      'Adicione administradores ou colaboradores ao seu tenant sem compartilhar uma única conta de administrador.',
    card_action: 'Explorar o Logto Cloud',
    self_hosted_card_title: 'Gerencie tenants com mais segurança usando os planos self-hosted',
    self_hosted_card_description:
      'Adicione administradores ou colaboradores ao seu tenant sem compartilhar uma única conta de administrador.',
    self_hosted_card_action: 'Explorar os planos self-hosted',
  },
  settings: {
    title: 'CONFIGURAÇÕES',
    description:
      'Defina o nome do locatário e visualize a região de hospedagem dos seus dados e o tipo de locatário.',
    tenant_id: 'ID do Locatário',
    tenant_name: 'Nome do Locatário',
    tenant_instance: 'Selecione sua instância',
    tenant_instance_description:
      'Selecione onde seu locatário será hospedado. Escolha Logto Cloud para infraestrutura pública compartilhada, ou uma instância privada para recursos dedicados.',
    tenant_region: 'Região de hospedagem',
    tenant_region_description:
      'A localização física onde seus recursos de locatário (usuários, aplicativos, etc.) estão hospedados. Isso não pode ser alterado após a criação.',
    tenant_region_tip:
      'Seus recursos do locatário estão hospedados na região {{region}}. <a>Veja mais</a>',
    environment_tag_development: 'Desenvolvimento',
    environment_tag_production: 'Produção',
    tenant_type: 'Tipo de locatário',
    development_description:
      'Apenas para testes e não deve ser usado em produção. Nenhuma assinatura é necessária. Possui todos os recursos profissionais, mas com limitações como um banner de entrada.',
    production_description:
      'Destinado a aplicativos usados por usuários finais e que podem exigir uma assinatura paga.',
    tenant_info_saved: 'As informações do locatário foram salvas com sucesso.',
    tenant_mfa: 'Autenticação multifator',
    tenant_mfa_description:
      'Exija que seus membros configurem a autenticação multifator para acessar este locatário.',
    oss_description: 'Gerencie como os membros acessam o Console nesta instância.',
    tenant_mfa_confirm_title: 'Exigir MFA para todos os membros?',
    tenant_mfa_confirm_description:
      'Estes membros ainda não configuraram a MFA. Eles continuam conectados e precisarão configurá-la no próximo login:',
    tenant_mfa_confirm_self:
      'Você também ainda não configurou a MFA. Configure-a nas configurações da sua conta antes do seu próximo login.',
    tenant_mfa_confirm_button: 'Exigir MFA',
    tenant_mfa_setup_required:
      'Este locatário exige autenticação multifator. Configure-a agora ou ela será solicitada no seu próximo login.',
    tenant_mfa_setup_action: 'Configurar MFA',
    enterprise_sso: 'Enterprise SSO',
    enterprise_sso_description:
      'Disponível em planos pagos. Entre em contato conosco para habilitar o Enterprise SSO para que todos os membros possam fazer login no console Logto Cloud usando o provedor de identidade da sua organização.',
  },
  full_env_tag: {
    development: 'Desenvolvimento',
    production: 'Produção',
  },
  view_only: {
    tag: 'Somente visualização',
    notification:
      'Você tem acesso somente de visualização a este locatário. Peça a um administrador do locatário se precisar fazer alterações.',
    hidden: 'Oculto para leitores',
  },
  linked_tenant: {
    development: 'Locatário de desenvolvimento associado',
    production: 'Locatário de produção vinculado',
    not_linked: 'Não vinculado',
    unlinked_dev_description:
      'Nas configurações do seu locatário Pro ou Enterprise, vincule este locatário como locatário de desenvolvimento associado. Depois, você poderá escolher até 10 usuários de teste para manter por mais de 90 dias.',
    placeholder: 'Selecione um locatário de desenvolvimento',
    description:
      'Você pode manter até 10 usuários de teste no locatário de desenvolvimento associado por mais de 90 dias.',
    dev_description:
      'Este locatário está vinculado a um locatário de produção e pode manter até 10 usuários de teste por mais de 90 dias.',
    free_description:
      'Para vincular um locatário de desenvolvimento, é necessário um plano Pro ou Enterprise.',
    link: 'Vincular locatário',
    unlink: 'Desvincular',
    no_tenants:
      'Nenhum locatário disponível. Você precisa ser administrador de um locatário de desenvolvimento sem vínculo.',
    unlink_title: 'Desvincular {{devTenant}} de {{tenant}}?',
    unlink_warning:
      'Na próxima limpeza programada, o Logto Cloud excluirá todas as contas de usuário em {{tenant}} criadas há mais de 90 dias.',
    convert:
      '{{devTenant}} é o locatário de desenvolvimento associado a {{tenant}}. Quando a conversão for concluída com sucesso, o vínculo será removido automaticamente e todos os usuários permanecerão em {{devTenant}}.',
    cancel:
      'Ao mudar para o plano gratuito, seu locatário de desenvolvimento será desvinculado imediatamente.',
    delete_dev: 'A exclusão deste locatário o desvinculará automaticamente de {{tenant}}.',
    delete_production:
      'A exclusão deste locatário desvinculará automaticamente o locatário de desenvolvimento.',
  },
  deletion_card: {
    title: 'EXCLUIR',
    tenant_deletion: 'Excluir locatário',
    tenant_deletion_description:
      'A exclusão do locatário resultará na remoção permanente de todos os dados de usuário e configuração associados. Por favor, prossiga com cuidado.',
    tenant_deletion_button: 'Excluir locatário',
  },
  leave_tenant_card: {
    title: 'SAIR',
    leave_tenant: 'Sair do locatário',
    leave_tenant_description:
      'Quaisquer recursos no locatário permanecerão, mas você não terá mais acesso a este locatário.',
    last_admin_note:
      'Para sair deste locatário, certifique-se de que pelo menos mais um membro tenha a função de Administrador.',
  },
  create_modal: {
    title: 'Criar inquilino',
    subtitle: 'Crie um novo locatário que tenha recursos e usuários isolados.',
    tenant_id: 'ID do Locatário',
    tenant_usage_purpose: 'Para que você deseja usar este locatário?',
    development_description:
      'Apenas para testes e não deve ser usado em produção. Nenhuma assinatura é necessária.',
    development_description_for_private_regions:
      'Apenas para testes e não deve ser usado em produção.',
    development_hint:
      'Possui todos os recursos profissionais, mas com limitações como um banner de entrada.',
    production_description: 'Para uso por usuários finais e pode exigir uma assinatura paga.',
    available_plan: 'Plano disponível:',
    create_button: 'Criar inquilino',
    tenant_name_placeholder: 'Meu inquilino',
    tenant_created: 'Locatário criado com sucesso.',
    invitation_failed:
      'Algumas convites falharam ao serem enviadas. Por favor, tente novamente em Configurações -> Membros mais tarde.',
    tenant_type_description: 'Isso não pode ser alterado após a criação.',
    tenant_id_invalid:
      'O ID do inquilino pode conter apenas letras minúsculas, números e hífens, e não deve exceder {{max}} caracteres.',
    tenant_id_placeholder: 'Seu ID de inquilino',
    tenant_id_tip:
      'Personalize o ID do inquilino. Se deixado em branco, o Logto irá gerar um ID padrão. O ID do inquilino não pode ser alterado após a criação.',
  },
  dev_tenant_migration: {
    title:
      'Agora você pode experimentar nossos recursos Pro gratuitamente criando um novo “locatário de desenvolvimento”!',
    affect_title: 'Como isso afeta você?',
    hint_1:
      'Estamos substituindo as antigas <strong>etiquetas de ambiente</strong> por dois novos tipos de locatário: <strong>“Desenvolvimento”</strong> e <strong>“Produção”</strong>.',
    hint_2:
      'Para garantir uma transição contínua e funcionalidade ininterrupta, todos os locatários criados anteriormente serão elevados ao tipo de locatário <strong>Produção</strong> juntamente com sua assinatura anterior.',
    hint_3: 'Não se preocupe, todas as suas outras configurações permanecerão as mesmas.',
    about_tenant_type: 'Sobre o tipo de locatário',
  },
  delete_modal: {
    title: 'Excluir locatário',
    description_line1:
      'Tem certeza de que deseja excluir o seu locatário "<span>{{name}}</span>" com a etiqueta de sufixo de ambiente "<span>{{tag}}</span>"? Esta ação não pode ser desfeita e resultará na exclusão permanente de todos os seus dados e informações do locatário.',
    messaging_credits:
      'Você ainda tem {{balance}} USD em créditos de mensagens. Após a exclusão, não será possível usar esses créditos nem ver as faturas no Console. O reembolso não é automático. Para solicitá-lo, <supportLink>entre em contato com o suporte</supportLink> antes de excluir o locatário. <invoiceLink>Salve suas faturas</invoiceLink> primeiro.',
    description_line2:
      'Antes de excluir o locatário, talvez possamos ajudar você. <span><a>Entre em contato conosco por e-mail</a></span>',
    description_line3:
      'Se deseja prosseguir, digite o nome do locatário "<span>{{name}}</span>" para confirmar.',
    delete_button: 'Excluir permanentemente',
    cannot_delete_title: 'Não é possível excluir este inquilino',
    cannot_delete_description:
      'Desculpe, no momento você não pode excluir este locatário. Certifique-se de que está no Plano Gratuito e tenha pago todas as faturas pendentes.',
  },
  leave_tenant_modal: {
    description: 'Tem certeza de que deseja sair deste locatário?',
    leave_button: 'Sair',
  },
  tenant_landing_page: {
    title: 'Você ainda não criou um inquilino',
    description:
      'Para começar a configurar seu projeto com o Logto, crie um novo inquilino. Se você precisar fazer logout ou excluir sua conta, basta clicar no botão do avatar no canto superior direito.',
    create_tenant_button: 'Criar inquilino',
  },
  status: {
    mau_exceeded: 'MAU Excedido',
    token_exceeded: 'Token excedido',
    suspended: 'Suspenso',
    overdue: 'Atrasado',
  },
  tenant_suspended_page: {
    title: 'Locatário suspenso. Entre em contato para restaurar o acesso.',
    description_1:
      'Lamentamos informar que sua conta de locatário foi temporariamente suspensa devido a uso indevido, incluindo exceder os limites de MAU, pagamentos em atraso ou outras ações não autorizadas.',
    description_2:
      'Se precisar de mais esclarecimentos, tiver alguma preocupação ou desejar restaurar a funcionalidade total e desbloquear seus locatários, entre em contato conosco imediatamente.',
  },
  production_tenant_notification: {
    text: 'Você está em um locatário de desenvolvimento para teste gratuito. Crie um locatário de produção para entrar em operação.',
    action: 'Criar locatário',
  },
};

export default Object.freeze(tenants);
