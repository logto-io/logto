import quota_item from './quota-item.js';
import quota_table from './quota-table.js';
import usage from './usage.js';

const subscription = {
  comparison: {
    monthly_pricing: 'Monatliche Preise',
    free: 'Kostenlos',
    pro: 'Pro',
    enterprise: 'Enterprise',
  },
  free_plan: 'Kostenloser plan',
  free_plan_description: 'Für Nebenprojekte und erste Logto-Tests. Keine Kreditkarte erforderlich.',
  pro_plan: 'Pro plan',
  pro_plan_description: 'Für Unternehmen, die sorgenfrei von Logto profitieren möchten.',
  enterprise: 'Enterprise-Plan',
  enterprise_description:
    'Für große Teams und Unternehmen mit Anforderungen in Unternehmensqualität.',
  admin_plan: 'Admin-Plan',
  dev_plan: 'Entwicklungsplan',
  self_hosted_pro_plan: 'Self-Hosted Pro-Plan',
  self_hosted_enterprise_plan: 'Self-Hosted Enterprise-Plan',
  current_plan: 'Aktueller Plan',
  current_plan_description:
    'Hier ist dein aktueller Tarif. Du kannst einfach deinen Tarifverbrauch einsehen, deine anstehende Rechnung überprüfen und bei Bedarf Änderungen an deinem Tarif vornehmen.',
  plan_usage: 'Plan-Nutzung',
  plan_cycle: 'Plan-Zyklus: {{period}}. Die Nutzung wird am {{renewDate}} erneuert.',
  next_bill: 'Ihre bevorstehende Rechnung',
  next_bill_hint: 'Weitere Informationen zur Berechnung finden Sie in diesem <a>Artikel</a>.',
  next_bill_tip:
    'Die hier angezeigten Preise sind ohne Steuern und können geringfügigen Verzögerungen bei der Aktualisierung unterliegen. Der Steuerbetrag wird basierend auf den von Ihnen bereitgestellten Informationen und den lokalen regulatorischen Anforderungen berechnet und in Ihren Rechnungen angezeigt.',
  manage_payment: 'Zahlung verwalten',
  overfill_quota_warning:
    'Sie haben Ihr Quotenlimit erreicht. Um Probleme zu vermeiden, upgraden Sie den Plan.',
  upgrade_pro: 'Pro upgraden',
  update_payment: 'Zahlung aktualisieren',
  payment_error:
    'Es wurde ein Zahlungsproblem festgestellt. Der Betrag von ${{price, number}} für den vorherigen Zyklus kann nicht verarbeitet werden. Aktualisieren Sie die Zahlung, um eine Aussetzung des Logto-Dienstes zu vermeiden.',
  downgrade: 'Herabstufen',
  current: 'Aktuell',
  upgrade: 'Upgrade',
  quota_table,
  billing_history: {
    invoice_column: 'Rechnungen',
    status_column: 'Status',
    amount_column: 'Betrag',
    invoice_created_date_column: 'Rechnungsdatum',
    invoice_status: {
      void: 'Storniert',
      paid: 'Bezahlt',
      open: 'Offen',
      uncollectible: 'Überfällig',
    },
  },
  quota_item,
  cancel_feedback_modal: {
    title: 'Schade, dass Sie gehen',
    description:
      'Ihr Abonnement wurde gekündigt. Ihr Feedback hilft uns, Logto besser zu machen. Wir lesen jede Antwort.',
    before_cancel_title: 'Bevor Sie kündigen',
    before_cancel_description:
      'Ihr Feedback hilft uns, Logto besser zu machen. Wir lesen jede Antwort.',
    what_made_you_cancel: 'Was hat Sie zur Kündigung bewogen?',
    how_to_reconsider: 'Was könnten wir tun, damit Sie es sich noch einmal überlegen?',
  },
  downgrade_modal: {
    messaging_credits:
      'Ihr Nachrichtenguthaben von {{balance}} verfällt nicht. Nach einem erneuten Upgrade auf Pro können Sie es wieder nutzen. Erstattungen erfolgen nicht automatisch. Wenden Sie sich dafür an den Support.',
    title: 'Sind Sie sicher, dass Sie herabstufen möchten?',
    description:
      'Wenn Sie sich für den Wechsel zum <targetName/> entscheiden, beachten Sie bitte, dass Sie keinen Zugriff mehr auf die Quote und die Funktionen haben, die zuvor in <currentName/> enthalten waren.',
    before: 'Vorher: <name/>',
    after: 'Nachher: <name />',
    downgrade: 'Herabstufen',
  },
  not_eligible_modal: {
    downgrade_title: 'Downgrade nicht möglich',
    downgrade_description:
      'Stellen Sie sicher, dass Sie die folgenden Kriterien erfüllen, bevor Sie auf <name/> downgraden.',
    downgrade_help_tip: 'Hilfe beim Downgrade benötigt? <a>Kontaktieren Sie uns</a>.',
    upgrade_title: 'Freundliche Erinnerung für unsere geschätzten Early Adopters',
    upgrade_description:
      'Sie nutzen derzeit mehr als das, was <name /> erlaubt. Logto ist nun offiziell und bietet Funktionen, die auf jeden Tarif zugeschnitten sind. Bevor Sie ein Upgrade auf den <name /> in Betracht ziehen, stellen Sie sicher, dass Sie die folgenden Kriterien für das Upgrade erfüllen.',
    upgrade_pro_tip: ' Oder erwägen Sie ein Upgrade auf den Pro plan.',
    upgrade_help_tip: 'Hilfe beim Upgrade benötigt? <a>Kontaktieren Sie uns</a>.',
    a_maximum_of: 'Maximal <item/>',
  },
  billing_customer_modal: {
    title: 'Wähle ein Abrechnungskonto',
    description:
      'Wähle ein bestehendes Abrechnungskonto aus oder erstelle ein neues. Du kannst die Zahlungsdetails auf der nächsten Seite ändern.',
    account: 'Abrechnungskonto',
    new_account: 'Neues Abrechnungskonto',
    default_account: 'Standard',
  },
  upgrade_success: 'Erfolgreich auf <name/> hochgestuft',
  downgrade_success: 'Erfolgreich auf <name/> herabgestuft',
  subscription_check_pending:
    'Deine Zahlung wurde abgeschlossen. Das Einrichten deines Abonnements dauert länger als gewöhnlich.',
  no_subscription: 'Kein Abonnement',
  usage,
  token_usage_notification: {
    exceeded:
      'Du hast 100 % deines Quotenlimits überschritten. Benutzer können sich nicht mehr richtig einloggen. Bitte upgrade sofort, um Unannehmlichkeiten zu vermeiden.',
    close_to_limit:
      'Du hast fast dein Token-Nutzungslimit erreicht. Logto wird keine Token mehr ausstellen, falls deine Nutzung 100 % überschreitet. Bitte upgrade den Gratis-Tarif, um Unannehmlichkeiten zu vermeiden.',
    dev_plan_exceeded:
      'Dieser Mandant hat das Token-Limit gemäß der Entitätsrichtlinie von Logto erreicht.',
  },
};

export default Object.freeze(subscription);
