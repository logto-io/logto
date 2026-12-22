import quota_item from './quota-item.js';
import quota_table from './quota-table.js';
import usage from './usage.js';

const subscription = {
  comparison: {
    monthly_pricing: 'Monthly pricing',
    free: 'Free',
    pro: 'Pro',
    enterprise: 'Enterprise',
  },
  free_plan: 'Free plan',
  free_plan_description: 'For side projects and initial Logto trials. No credit card.',
  pro_plan: 'Pro plan',
  pro_plan_description: 'For businesses benefit worry-free with Logto.',
  enterprise: 'Enterprise plan',
  enterprise_description: 'For large teams and businesses with enterprise-grade requirements.',
  admin_plan: 'Admin plan',
  dev_plan: 'Development plan',
  self_hosted_pro_plan: 'Self-hosted Pro plan',
  self_hosted_enterprise_plan: 'Self-hosted Enterprise plan',
  current_plan: 'Current plan',
  current_plan_description:
    'Here’s your current plan. You can easily see your plan usage, check your upcoming bill, and make changes to your plan as needed.',
  plan_usage: 'Plan usage',
  plan_cycle: 'Plan cycle: {{period}}. Usage renews on {{renewDate}}.',
  next_bill: 'Your upcoming bill',
  next_bill_hint: 'To learn more about the calculation, please refer to this <a>article</a>.',
  next_bill_tip:
    'The prices displayed here are tax-exclusive and may be subject to a slight delay in updates. The tax amount will be calculated based on the information you provide and your local regulatory requirements, and will be shown in your invoices.',
  manage_payment: 'Manage payment',
  overfill_quota_warning:
    'You have reached your quota limit. To prevent any issues, upgrade the plan.',
  upgrade_pro: 'Upgrade to Pro',
  update_payment: 'Update payment',
  payment_error:
    'Payment issue detected. Unable to process ${{price, number}} for previous cycle. Update payment to avoid Logto service suspension.',
  downgrade: 'Downgrade',
  current: 'Current',
  upgrade: 'Upgrade',
  quota_table,
  billing_history: {
    invoice_column: 'Invoices',
    status_column: 'Status',
    amount_column: 'Amount',
    invoice_created_date_column: 'Invoice created date',
    invoice_status: {
      void: 'Canceled',
      paid: 'Paid',
      open: 'Open',
      uncollectible: 'Overdue',
    },
  },
  quota_item,
  cancel_feedback_modal: {
    title: 'Sorry to see you go',
    description:
      'Your subscription has been canceled. Your feedback helps us make Logto better. We read every response.',
    before_cancel_title: 'Before you cancel',
    before_cancel_description: 'Your feedback helps us make Logto better. We read every response.',
    what_made_you_cancel: 'What made you decide to cancel?',
    how_to_reconsider: 'What could we do to make you reconsider?',
  },
  downgrade_modal: {
    messaging_credits:
      'Your {{balance}} in messaging credits won’t expire. You can use them again when you upgrade to Pro. Refunds aren’t automatic. Contact support to request one.',
    title: 'Are you sure you want to downgrade?',
    description:
      'If you choose to switch to the <targetName/>, please note that you will no longer have access to the quota and features that were previously in <currentName/>.',
    before: 'Before: <name/>',
    after: 'After: <name />',
    downgrade: 'Downgrade',
  },
  not_eligible_modal: {
    downgrade_title: 'You are not eligible for downgrade',
    downgrade_description:
      'Make sure you meet the following criteria before downgrading to the <name/>.',
    downgrade_help_tip: 'Need help downgrading? <a>Contact us</a>.',
    upgrade_title: 'Friendly reminder for our honoured early adopters',
    upgrade_description:
      'You’re currently using more than what the <name /> allows. Logto is now official, including features tailored to each plan. Before you consider upgrading to the <name />, make sure you meet the following criteria before upgrading.',
    upgrade_pro_tip: ' Or considering upgrading to Pro plan.',
    upgrade_help_tip: 'Need help upgrading? <a>Contact us</a>.',
    a_maximum_of: 'A maximum of <item/>',
  },
  billing_customer_modal: {
    title: 'Choose a billing account',
    description:
      'Select an existing billing account or create a new one. You can change payment details on the next page.',
    account: 'Billing account',
    new_account: 'New billing account',
    default_account: 'Default',
  },
  upgrade_success: 'Successfully upgraded to <name/>',
  downgrade_success: 'Successfully downgraded to <name/>',
  subscription_check_pending:
    'Your payment went through. Setting up your subscription is taking longer than usual.',
  no_subscription: 'No subscription',
  usage,
  token_usage_notification: {
    exceeded:
      'You have exceeded 100% of your quota limit. Users will no longer be able to log in properly. Please upgrade immediately to avoid any inconvenience.',
    close_to_limit:
      'You almost reached your token usage limit. Logto will stop granting token if your usage exceeds 100%. Please upgrade Free plan to avoid any inconvenience.',
    dev_plan_exceeded: "This tenant has reached the token limit per Logto's entity limit policy.",
  },
};

export default Object.freeze(subscription);
