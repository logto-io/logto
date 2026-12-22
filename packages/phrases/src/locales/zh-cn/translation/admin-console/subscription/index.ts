import quota_item from './quota-item.js';
import quota_table from './quota-table.js';
import usage from './usage.js';

const subscription = {
  comparison: {
    monthly_pricing: '每月价格',
    free: '免费版',
    pro: '专业版',
    enterprise: '企业版',
  },
  free_plan: '免费计划',
  free_plan_description: '适用于边项目和初始 Logto 试用，无需信用卡。',
  pro_plan: '专业计划',
  pro_plan_description: '适用于企业付费无忧。',
  enterprise: '企业计划',
  enterprise_description: '适用于大型团队和具有企业级需求的企业。',
  admin_plan: '管理员计划',
  dev_plan: '开发计划',
  self_hosted_pro_plan: '自托管专业计划',
  self_hosted_enterprise_plan: '自托管企业计划',
  current_plan: '当前计划',
  current_plan_description:
    '以下是您当前的计划。您可以轻松查看计划使用情况，检查即将到来的账单，并根据需要对计划进行更改。',
  plan_usage: '计划使用情况',
  plan_cycle: '计划周期：{{period}}，使用情况将于{{renewDate}}续订。',
  next_bill: '你即将到来的账单',
  next_bill_hint: '要了解有关计算的更多信息，请参阅此<a>文章</a>。',
  next_bill_tip:
    '此处显示的价格不含税，更新可能会有轻微延迟。税额将基于您提供的信息和当地法规要求计算，并将在您的发票中显示。',
  manage_payment: '管理付款',
  overfill_quota_warning: '您已达到配额限制。为防止任何问题，请升级计划。',
  upgrade_pro: '升级专业计划',
  update_payment: '更新付款信息',
  payment_error:
    '检测到付款问题。无法处理前一周期的{{price, number}}美元。更新付款以避免 Logto 服务中断。',
  downgrade: '降级',
  current: '当前',
  upgrade: '升级',
  quota_table,
  billing_history: {
    invoice_column: '发票',
    status_column: '状态',
    amount_column: '金额',
    invoice_created_date_column: '发票创建日期',
    invoice_status: {
      void: '已取消',
      paid: '已支付',
      open: '未完成',
      uncollectible: '逾期未付',
    },
  },
  quota_item,
  cancel_feedback_modal: {
    title: '很遗憾您要离开',
    description:
      '您的订阅已取消。您的反馈将帮助我们把 Logto 做得更好。每一条反馈我们都会认真阅读。',
    before_cancel_title: '取消之前',
    before_cancel_description: '您的反馈将帮助我们把 Logto 做得更好。每一条反馈我们都会认真阅读。',
    what_made_you_cancel: '是什么让您决定取消？',
    how_to_reconsider: '我们做些什么能让您重新考虑？',
  },
  downgrade_modal: {
    messaging_credits:
      '您的消息服务余额为 {{balance}}，不会过期。重新升级到 Pro 后即可继续使用。余额不会自动退还，如需退款，请联系支持团队。',
    title: '确认要降级吗？',
    description:
      '如果您选择切换到 <targetName/>，请注意您将不再可以使用以前在 <currentName/> 中的配额和功能。',
    before: '之前：<name/>',
    after: '之后：<name />',
    downgrade: '降级',
  },
  not_eligible_modal: {
    downgrade_title: '您不符合降级条件',
    downgrade_description: '降级到<name/>前，请确保满足以下条件。',
    downgrade_help_tip: '需要降级帮助？<a>联系我们</a>。',
    upgrade_title: '致尊敬的早期采用者的友善提醒',
    upgrade_description:
      '您当前的使用量超过了 <name /> 允许的范围。Logto 现已正式发布，包括针对每个计划量身定制的功能。在考虑升级到 <name /> 之前，请确保您满足以下升级条件。',
    upgrade_pro_tip: ' 或者考虑升级到专业版计划。',
    upgrade_help_tip: '需要升级帮助？<a>联系我们</a>。',
    a_maximum_of: '最多<item/>',
  },
  billing_customer_modal: {
    title: '选择一个计费账户',
    description: '选择已有的计费账户或创建新账户。你可以在下一页更改付款详情。',
    account: '计费账户',
    new_account: '新计费账户',
    default_account: '默认',
  },
  upgrade_success: '成功升级到 <name/>',
  downgrade_success: '成功降级到 <name/>',
  subscription_check_pending: '您的付款已处理。设置您的订阅比平时需要更长时间。',
  no_subscription: '无订阅',
  usage,
  token_usage_notification: {
    exceeded: '你已超过 100% 的配额限制。用户将无法正常登录。请立即升级以避免任何不便。',
    close_to_limit:
      '你几乎达到了令牌使用限制。如果使用量超过 100%，Logto 将停止颁发令牌。请升级免费计划以避免任何不便。',
    dev_plan_exceeded: '此租户已达到 Logto 实体限制政策规定的令牌限制。',
  },
};

export default Object.freeze(subscription);
