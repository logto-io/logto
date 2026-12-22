import quota_item from './quota-item.js';
import quota_table from './quota-table.js';
import usage from './usage.js';

const subscription = {
  comparison: {
    monthly_pricing: 'Preços mensais',
    free: 'Grátis',
    pro: 'Pro',
    enterprise: 'Enterprise',
  },
  free_plan: 'Plano Gratuito',
  free_plan_description:
    'Para projetos pessoais e avaliações iniciais do Logto. Sem cartão de crédito.',
  pro_plan: 'Plano Pro',
  pro_plan_description: 'Para empresas se beneficiarem tranquilo com o Logto.',
  enterprise: 'Plano Empresa',
  enterprise_description: 'Para grandes equipes e empresas com requisitos de nível empresarial.',
  admin_plan: 'Plano de administrador',
  dev_plan: 'Plano de desenvolvimento',
  self_hosted_pro_plan: 'Plano Pro self-hosted',
  self_hosted_enterprise_plan: 'Plano Empresa self-hosted',
  current_plan: 'Plano Atual',
  current_plan_description:
    'Aqui está o seu plano atual. Você pode facilmente ver o uso do seu plano, verificar a sua próxima fatura e fazer alterações no plano, conforme necessário.',
  plan_usage: 'Uso do plano',
  plan_cycle: 'Ciclo do plano: {{period}}. O uso é renovado em {{renewDate}}.',
  next_bill: 'Sua próxima fatura',
  next_bill_hint: 'Para saber mais sobre o cálculo, consulte este <a>artigo</a>.',
  next_bill_tip:
    'Os preços exibidos aqui são sem impostos e podem estar sujeitos a um ligeiro atraso nas atualizações. O montante do imposto será calculado com base nas informações que você fornecer e nos requisitos regulamentares locais, e será mostrado nas suas faturas.',
  manage_payment: 'Gerenciar pagamento',
  overfill_quota_warning:
    'Você atingiu o limite de cota. Para evitar problemas, faça upgrade do plano.',
  upgrade_pro: 'Upgrade Pro',
  update_payment: 'Atualizar pagamento',
  payment_error:
    'Detectado um problema de pagamento. Não é possível processar $ {{price, number}} para o ciclo anterior. Atualize o pagamento para evitar a suspensão do serviço Logto.',
  downgrade: 'Downgrade',
  current: 'Atual',
  upgrade: 'Atualizar',
  quota_table,
  billing_history: {
    invoice_column: 'Faturas',
    status_column: 'Status',
    amount_column: 'Valor',
    invoice_created_date_column: 'Data de criação da fatura',
    invoice_status: {
      void: 'Cancelada',
      paid: 'Paga',
      open: 'Em aberto',
      uncollectible: 'Vencida',
    },
  },
  quota_item,
  cancel_feedback_modal: {
    title: 'Que pena ver você partir',
    description:
      'Sua assinatura foi cancelada. Seu feedback nos ajuda a melhorar o Logto. Lemos todas as respostas.',
    before_cancel_title: 'Antes de cancelar',
    before_cancel_description:
      'Seu feedback nos ajuda a melhorar o Logto. Lemos todas as respostas.',
    what_made_you_cancel: 'O que fez você decidir cancelar?',
    how_to_reconsider: 'O que poderíamos fazer para você reconsiderar?',
  },
  downgrade_modal: {
    messaging_credits:
      'Seu saldo de mensagens de {{balance}} não expira. Você poderá usá-lo novamente quando voltar ao Pro. O reembolso não é automático. Entre em contato com o suporte para solicitá-lo.',
    title: 'Tem certeza de que deseja fazer downgrade?',
    description:
      'Se você escolher mudar para o <targetName/>, observe que você não terá mais acesso à cota e aos recursos que estavam anteriormente no <currentName/>.',
    before: 'Antes: <name/>',
    after: 'Depois: <name />',
    downgrade: 'Downgrade',
  },
  not_eligible_modal: {
    downgrade_title: 'Você não é elegível para fazer downgrade',
    downgrade_description:
      'Certifique-se de atender aos seguintes critérios antes de fazer o downgrade para o plano <name/>.',
    downgrade_help_tip: 'Precisa de ajuda com o downgrade? <a>Contate-nos</a>.',
    upgrade_title: 'Lembrete amigável para nossos honrados early adopters',
    upgrade_description:
      'Você está usando atualmente mais do que o permitido pelo <name />. O Logto agora é oficial, incluindo recursos adaptados a cada plano. Antes de considerar a atualização para o <name />, verifique se você atende aos seguintes critérios antes de fazer o upgrade.',
    upgrade_pro_tip: ' Ou considere fazer o upgrade para o Plano Pro.',
    upgrade_help_tip: 'Precisa de ajuda com o upgrade? <a>Contate-nos</a>.',
    a_maximum_of: 'Um máximo de <item/>',
  },
  billing_customer_modal: {
    title: 'Escolha uma conta de faturamento',
    description:
      'Selecione uma conta de faturamento existente ou crie uma nova. Você pode alterar os detalhes do pagamento na próxima página.',
    account: 'Conta de faturamento',
    new_account: 'Nova conta de faturamento',
    default_account: 'Padrão',
  },
  upgrade_success: 'Atualizado com sucesso para <name/>',
  downgrade_success: 'Downgrade realizado com sucesso para <name/>',
  subscription_check_pending:
    'Seu pagamento foi processado. Configurar sua assinatura está levando mais tempo que o normal.',
  no_subscription: 'Nenhuma assinatura',
  usage,
  token_usage_notification: {
    exceeded:
      'Você excedeu 100% do seu limite de cota. Os usuários não poderão mais fazer login corretamente. Por favor, faça o upgrade imediatamente para evitar qualquer inconveniente.',
    close_to_limit:
      'Você quase atingiu o limite de uso de tokens. O Logto parará de conceder tokens se seu uso ultrapassar 100%. Por favor, faça o upgrade do plano Gratuito para evitar qualquer inconveniente.',
    dev_plan_exceeded:
      'Este tenant atingiu o limite de tokens de acordo com a política de limite de entidade do Logto.',
  },
};

export default Object.freeze(subscription);
