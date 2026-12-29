const tenants = {
  title: 'Definições',
  description: 'Gerir eficientemente as configurações do inquilino e personalizar o seu domínio.',
  oss_description:
    'Altere as definições da sua conta e faça a gestão das suas informações pessoais aqui para garantir a segurança da sua conta.',
  tabs: {
    settings: 'Definições',
    members: 'Membros',
    domains: 'Domínios',
    oidc_configs: 'Configurações de OIDC',
    subscription: 'Plano e faturação',
    billing_history: 'Histórico de faturação',
    license: 'Licença',
  },
  messaging: {
    title: 'Créditos de mensagens',
    sms_today: 'SMS de hoje',
    last_top_up: 'Último carregamento',
    edit_limit: 'Editar limite',
    ready: 'Pronto',
    paused: 'Envio de SMS suspenso. O limite diário é de 0 $.',
    limit_reached: 'Limite diário de SMS atingido.',
    limit_too_low:
      'O seu limite diário não cobre um SMS de {{price}}. Defina-o para, pelo menos, {{minimum}}.',
    reset: 'Reposto às {{time}}',
    available_today: '{{amount}} disponíveis hoje',
    balance_only: 'Só pode gastar o saldo disponível.',
    balance: 'Saldo da carteira',
    balance_description:
      'Créditos pré-pagos para o serviço de SMS integrado. Os créditos pagos não expiram.',
    top_up: 'Carregar',
    amount: 'Créditos a adicionar (USD)',
    checkout: 'Continuar para o pagamento',
    amount_error: 'Introduza um montante entre {{min}} e {{max}}, com até duas casas decimais.',
    checkout_pending:
      'O pagamento pode ainda estar a ser processado. O seu saldo será atualizado quando o pagamento for confirmado.',
    spend_limits: 'Limites diários de despesa',
    spend_limits_description:
      'Cada limite é reposto à meia-noite UTC e interrompe apenas o respetivo canal.',
    sms_limit: 'Limite diário de SMS (USD)',
    email_limit: 'Limite diário de excedentes de e-mail (USD)',
    unlimited: 'Sem limite',
    spent_today: 'Gasto hoje: {{amount}}',
    limit_error: 'Introduza um montante não negativo com até duas casas decimais.',
    countries: 'Países permitidos para SMS',
    countries_description:
      'Só é possível enviar SMS para os países selecionados. Por cada SMS aceite para envio, paga a taxa do Twilio Verify e o custo de entrega do operador, sem acréscimo. Se um código não for verificado, a taxa do Twilio Verify é reembolsada. O custo de entrega do operador não é reembolsável.',
    country: 'País ou região',
    rate: 'Tarifa (USD)',
    unsupported: 'Não suportado',
    view_pricing: 'Ver países suportados e preços',
    pricing: 'Cobertura e preços de SMS',
    pricing_description:
      'Os planos Pro e Enterprise permitem enviar SMS. Por cada SMS aceite para envio, paga a taxa do Twilio Verify e o custo de entrega do operador, sem acréscimo. Se um código não for verificado, a taxa do Twilio Verify é reembolsada. Ative os destinos após a configuração.',
    minimum_top_up: 'Carregamento mínimo: {{minimum}}.',
    search_countries: 'Pesquisar por país, região ou indicativo telefónico',
    enabled_count: 'Ativados: {{total}}',
    enabled_count_unsaved: 'Ativados: {{total}} (não guardado)',
    no_matching_country: 'Nenhum país ou região correspondente',
    no_longer_supported:
      '{{country}} já não está disponível. Remova este destino antes de guardar.',
    no_countries: 'Ative pelo menos um país antes de enviar SMS.',
    empty_balance: 'A sua carteira está vazia. Carregue-a para enviar SMS.',
    low_balance:
      'O seu saldo é inferior a $5. Carregue a carteira para evitar interrupções no envio de SMS.',
    manage: 'Gerir mensagens',
    history: 'Histórico de carregamentos',
    credited: 'Créditos adicionados',
    invoice: 'Ver fatura',
    logs: 'Registos de entrega',
    cost: 'Custo (USD)',
    error: 'Erro',
    upsell_title: 'Logto SMS Service',
    upsell_description:
      'Envie SMS de verificação sem configurar um fornecedor. Disponível nos planos Pro e Enterprise com créditos pré-pagos.',
  },
  license: {
    purchase_title: 'PLANOS SELF-HOSTED',
    purchase_description:
      'Os planos Pro e Empresa self-hosted desbloqueiam funcionalidades pagas na sua própria instância, como ocultar a marca Logto, usar a sua própria interface, colaboração na consola e aplicações SAML ilimitadas. Compre um plano para obter a sua chave de licença.',
    buy_license_button: 'Comprar uma licença',
    install_title: 'INSTALAR LICENÇA',
    install_description: 'Cole a chave de licença que recebeu ao comprar um plano self-hosted.',
    install_button: 'Instalar licença',
    key_field: 'Chave de licença',
    key_field_cloud_description:
      'A chave é verificada na sua instância e enviada para a Logto quando a licença é atualizada. Obtenha uma chave nova no Logto Cloud se a que tem expirou.',
    key_placeholder: 'Cole aqui a sua chave de licença',
    installed_toast: 'Licença instalada com sucesso.',
    details_title: 'LICENÇA',
    details_description: 'A licença instalada nesta instância e o que concede.',
    plan_field: 'Plano',
    environment_field: 'Ambiente',
    environment_production: 'Produção',
    environment_non_production: 'Não produção',
    expires_at_field: 'Expira em',
    installed_at_field: 'Instalada em',
    last_refreshed_at_field: 'Última atualização em',
    grace_ends_at_field: 'O período de tolerância termina em',
    refresh_expired_description:
      'A chave de licença expirou em {{expiresAt}}. As funcionalidades licenciadas continuam disponíveis até {{graceEndsAt}} enquanto o Logto tenta atualizá-la.',
    refresh_refused_description:
      'A atualização da licença foi recusada porque a licença está {{reason}}. As funcionalidades licenciadas continuam disponíveis até {{graceEndsAt}}.',
    refusal_reason_canceled: 'cancelada',
    refusal_reason_unpaid: 'não paga',
    refusal_reason_expired: 'expirada',
    refusal_reason_revoked: 'revogada',
    refusal_reason_unknown: 'indisponível',
    grace_expired_cloud_description:
      'O período de tolerância da licença terminou em {{graceEndsAt}}. Esta implementação reverteu para as predefinições do OSS. Obtenha uma nova chave de licença no Logto Cloud e instale-a novamente.',
    get_fresh_key_button: 'Obter uma nova chave de licença',
    replace_button: 'Substituir licença',
    usage_banner_description:
      'Esta implementação ultrapassa os limites de utilização do seu plano self-hosted:',
    usage_banner_metric: '{{metric}}: {{value}} (limite {{limit}})',
    usage_banner_action:
      'Contacte-nos no prazo de 30 dias para atualizar o plano ou reduzir a utilização.',
    usage_metric_mau: 'Utilizadores ativos mensais',
    usage_metric_access_tokens: 'Tokens de acesso mensais',
    usage_metric_production_deployments: 'Implementações de produção',
    build_integrity_field: 'Compilação',
    build_integrity_official: 'Oficial',
    build_integrity_unofficial: 'Não oficial',
    build_integrity_modified: 'Modificada',
    build_integrity_unofficial_description:
      'Esta implementação não está a executar uma compilação oficial de lançamento do Logto. O suporte do Logto pode não conseguir ajudar em problemas causados por código modificado. Não é permitido adulterar a verificação de licença nos Termos de Subscrição Auto-Alojada.',
    build_integrity_modified_description:
      'Alguns ficheiros nesta compilação de lançamento do Logto foram modificados. O suporte do Logto pode não conseguir ajudar em problemas causados por código modificado. Não é permitido adulterar a verificação de licença nos Termos de Subscrição Auto-Alojada.',
    build_integrity_terms_action: 'Ver termos',
  },
  members: {
    card_title: 'Gira inquilinos com mais segurança com o Logto Cloud',
    card_description:
      'Adicione administradores ou colaboradores ao seu inquilino sem partilhar uma única conta de administrador.',
    card_action: 'Explorar o Logto Cloud',
    self_hosted_card_title: 'Gira inquilinos com mais segurança com os planos self-hosted',
    self_hosted_card_description:
      'Adicione administradores ou colaboradores ao seu inquilino sem partilhar uma única conta de administrador.',
    self_hosted_card_action: 'Explorar os planos self-hosted',
  },
  settings: {
    title: 'DEFINIÇÕES',
    description:
      'Defina o nome do inquilino e veja a região de hospedagem dos seus dados e o tipo de inquilino.',
    tenant_id: 'ID do Inquilino',
    tenant_name: 'Nome do Inquilino',
    tenant_instance: 'Selecione a sua instância',
    tenant_instance_description:
      'Selecione onde o seu inquilino será hospedado. Escolha Logto Cloud para infraestrutura pública compartilhada ou uma instância privada para recursos dedicados.',
    tenant_region: 'Região de hospedagem',
    tenant_region_description:
      'A localização física onde os recursos do seu inquilino (utilizadores, aplicações, etc.) estão hospedados. Isto não pode ser alterado após a criação.',
    tenant_region_tip:
      'Os recursos do seu inquilino são hospedados na região {{region}}. <a>Saiba mais</a>',
    environment_tag_development: 'Dev',
    environment_tag_production: 'Prod',
    tenant_type: 'Tipo de inquilino',
    development_description:
      'Apenas para testes e não deve ser usado em produção. Não é necessário nenhum plano de subscrição. Tem todas as funcionalidades profissionais, mas tem limitações, como um banner de início de sessão.',
    production_description:
      'Destinado a aplicações que estão a ser utilizadas por utilizadores finais e que podem exigir uma subscrição paga.',
    tenant_info_saved: 'A informação do inquilino foi guardada com sucesso.',
    tenant_mfa: 'Autenticação multifator',
    tenant_mfa_description:
      'Exija que os seus membros configurem a autenticação multifator para aceder a este inquilino.',
    oss_description: 'Gira a forma como os membros acedem à Consola nesta instância.',
    tenant_mfa_confirm_title: 'Exigir MFA para todos os membros?',
    tenant_mfa_confirm_description:
      'Estes membros ainda não configuraram a MFA. Continuam com sessão iniciada e terão de a configurar no próximo início de sessão:',
    tenant_mfa_confirm_self:
      'Também ainda não configurou a MFA. Configure-a nas definições da sua conta antes do próximo início de sessão.',
    tenant_mfa_confirm_button: 'Exigir MFA',
    tenant_mfa_setup_required:
      'Este inquilino exige autenticação multifator. Configure-a agora ou ser-lhe-á pedida no próximo início de sessão.',
    tenant_mfa_setup_action: 'Configurar MFA',
    enterprise_sso: 'Enterprise SSO',
    enterprise_sso_description:
      'Disponível em planos pagos. Contacte-nos para ativar o Enterprise SSO para que todos os membros possam iniciar sessão na consola Logto Cloud usando o fornecedor de identidade da sua organização.',
  },
  full_env_tag: {
    development: 'Desenvolvimento',
    production: 'Produção',
  },
  view_only: {
    tag: 'Apenas visualização',
    notification:
      'Tem acesso apenas de visualização a este inquilino. Peça a um administrador do inquilino se precisar de fazer alterações.',
    hidden: 'Oculto para leitores',
  },
  linked_tenant: {
    development: 'Inquilino de desenvolvimento associado',
    production: 'Inquilino de produção associado',
    not_linked: 'Não associado',
    unlinked_dev_description:
      'Nas definições do seu inquilino Pro ou Enterprise, associe este inquilino como inquilino de desenvolvimento. Em seguida, pode escolher até 10 utilizadores de teste para manter durante mais de 90 dias.',
    placeholder: 'Selecione um inquilino de desenvolvimento',
    description:
      'Pode manter até 10 utilizadores de teste no inquilino de desenvolvimento associado durante mais de 90 dias.',
    dev_description:
      'Este inquilino está associado a um inquilino de produção e pode manter até 10 utilizadores de teste durante mais de 90 dias.',
    free_description:
      'Para associar um inquilino de desenvolvimento, é necessário um plano Pro ou Enterprise.',
    link: 'Associar inquilino',
    unlink: 'Desassociar',
    no_tenants:
      'Não existem inquilinos disponíveis. Tem de ser administrador de um inquilino de desenvolvimento ainda não associado.',
    unlink_title: 'Desassociar {{devTenant}} de {{tenant}}?',
    unlink_warning:
      'Na próxima limpeza agendada, o Logto Cloud eliminará todas as contas de utilizador de {{tenant}} criadas há mais de 90 dias.',
    convert:
      '{{devTenant}} é o inquilino de desenvolvimento associado a {{tenant}}. Quando a conversão for concluída com êxito, a associação terminará automaticamente e todos os utilizadores permanecerão em {{devTenant}}.',
    cancel:
      'A mudança para o plano gratuito desassocia imediatamente o seu inquilino de desenvolvimento.',
    delete_dev: 'A eliminação deste inquilino desassocia-o automaticamente de {{tenant}}.',
    delete_production:
      'A eliminação deste inquilino desassocia automaticamente o inquilino de desenvolvimento.',
  },
  deletion_card: {
    title: 'ELIMINAR',
    tenant_deletion: 'Eliminar inquilino',
    tenant_deletion_description:
      'A eliminação do inquilino resultará na remoção permanente de todos os dados de utilizador e configuração associados. Por favor, proceda com cuidado.',
    tenant_deletion_button: 'Eliminar inquilino',
  },
  leave_tenant_card: {
    title: 'SAIR',
    leave_tenant: 'Sair do inquilino',
    leave_tenant_description:
      'Quaisquer recursos no inquilino permanecerão, mas deixará de ter acesso a este inquilino.',
    last_admin_note:
      'Para sair deste inquilino, certifique-se de que pelo menos mais um membro tem a função de Administrador.',
  },
  create_modal: {
    title: 'Criar inquilino',
    subtitle: 'Crie um novo inquilino que tenha recursos e utilizadores isolados.',
    tenant_id: 'ID do Inquilino',
    tenant_usage_purpose: 'Para que pretende utilizar este inquilino?',
    development_description:
      'Apenas para testes e não deve ser usado em produção. Não é necessário nenhum plano de subscrição.',
    development_description_for_private_regions:
      'Apenas para testes e não deve ser usado em produção.',
    development_hint:
      'Tem todas as funcionalidades profissionais, mas tem limitações, como um banner de início de sessão.',
    production_description: 'Para uso por utilizadores finais e pode exigir uma subscrição paga.',
    available_plan: 'Plano disponível:',
    create_button: 'Criar inquilino',
    tenant_name_placeholder: 'Meu inquilino',
    tenant_created: 'Inquilino criado com sucesso.',
    invitation_failed:
      'Alguns convites falharam ao enviar. Por favor, tente novamente em Definições -> Membros mais tarde.',
    tenant_type_description: 'Isto não pode ser alterado após a criação.',
    tenant_id_invalid:
      'O ID do inquilino pode conter apenas letras minúsculas, números e hífens, e não deve exceder {{max}} caracteres.',
    tenant_id_placeholder: 'O seu ID de inquilino',
    tenant_id_tip:
      'Personalize o ID do inquilino. Se deixado em branco, o Logto irá gerar um ID predefinido. O ID do inquilino não pode ser alterado após a criação.',
  },
  dev_tenant_migration: {
    title:
      'Agora pode experimentar gratuitamente as nossas funcionalidades Pro ao criar um novo "inquilino de desenvolvimento"!',
    affect_title: 'Como isto o afeta?',
    hint_1:
      'Estamos a substituir as antigas <strong>etiquetas de ambiente</strong> por dois novos tipos de inquilino: <strong>“Desenvolvimento”</strong> e <strong>“Produção”</strong>.',
    hint_2:
      'Para garantir uma transição sem problemas e funcionalidade ininterrupta, todos os inquilinos criados anteriormente serão elevados ao tipo de inquilino <strong>Produção</strong> juntamente com a sua subscrição anterior.',
    hint_3: 'Não se preocupe, todas as outras definições permanecerão as mesmas.',
    about_tenant_type: 'Sobre o tipo de inquilino',
  },
  delete_modal: {
    title: 'Eliminar inquilino',
    description_line1:
      'Tem a certeza de que deseja eliminar o seu inquilino "<span>{{name}}</span>" com a etiqueta de sufixo de ambiente "<span>{{tag}}</span>"? Esta ação não pode ser desfeita e resultará na eliminação permanente de todos os seus dados e informações do inquilino.',
    messaging_credits:
      'Ainda tem {{balance}} USD em créditos de mensagens. Após a eliminação, não poderá utilizar estes créditos nem ver as faturas na consola. O reembolso não é automático. Para o solicitar, <supportLink>contacte o suporte</supportLink> antes de eliminar o inquilino. <invoiceLink>Guarde primeiro as suas faturas</invoiceLink>.',
    description_line2:
      'Antes de excluir o inquilino, talvez possamos ajudá-lo. <span><a>Contacte-nos por email</a></span>',
    description_line3:
      'Se quiser continuar, introduza o nome do inquilino "<span>{{name}}</span>" para confirmar.',
    delete_button: 'Eliminar permanentemente',
    cannot_delete_title: 'Não é possível apagar este inquilino',
    cannot_delete_description:
      'Desculpe, não é possível apagar este inquilino neste momento. Certifique-se de estar no Plano Gratuito e ter pago todas as faturas em atraso.',
  },
  leave_tenant_modal: {
    description: 'Tem a certeza de que deseja sair deste inquilino?',
    leave_button: 'Sair',
  },
  tenant_landing_page: {
    title: 'Ainda não criou um inquilino',
    description:
      'Para começar a configurar o seu projeto com o Logto, crie um novo inquilino. Se precisar de fazer logout ou excluir a sua conta, basta clicar no botão avatar no canto superior direito.',
    create_tenant_button: 'Criar inquilino',
  },
  status: {
    mau_exceeded: 'Limite MAU Excedido',
    token_exceeded: 'Token excedido',
    suspended: 'Suspenso',
    overdue: 'Atrasado',
  },
  tenant_suspended_page: {
    title: 'Inquilino suspenso. Contacte-nos para restaurar o acesso.',
    description_1:
      'Lamentamos informar que a sua conta de inquilino foi temporariamente suspensa devido a uso indevido, incluindo exceder os limites de MAU, pagamentos em atraso ou outras ações não autorizadas.',
    description_2:
      'Se precisar de mais esclarecimentos, tiver alguma preocupação ou desejar restaurar a funcionalidade completa e desbloquear os seus inquilinos, não hesite em contactar-nos imediatamente.',
  },
  production_tenant_notification: {
    text: 'Está no inquilino de desenvolvimento para testes gratuitos. Crie um inquilino de produção para entrar ao vivo.',
    action: 'Criar inquilino',
  },
};

export default Object.freeze(tenants);
