import quota_item from './quota-item.js';
import quota_table from './quota-table.js';
import usage from './usage.js';

const subscription = {
  comparison: {
    monthly_pricing: 'Tarifs mensuels',
    free: 'Gratuit',
    pro: 'Pro',
    enterprise: 'Entreprise',
  },
  free_plan: 'Plan Gratuit',
  free_plan_description:
    'Pour les projets secondaires et les premiers essais de Logto. Aucune carte de crédit.',
  pro_plan: 'Plan Professionnel',
  pro_plan_description: 'Pour les entreprises qui bénéficient de Logto sans soucis.',
  enterprise: 'Plan Entreprise',
  enterprise_description:
    'Pour les grandes équipes et les entreprises avec des exigences de niveau entreprise.',
  admin_plan: 'Plan Admin',
  dev_plan: 'Plan Développement',
  self_hosted_pro_plan: 'Plan Professionnel auto-hébergé',
  self_hosted_enterprise_plan: 'Plan Entreprise auto-hébergé',
  current_plan: 'Plan Actuel',
  current_plan_description:
    "Voici votre plan actuel. Vous pouvez facilement consulter l'utilisation de votre plan, vérifier votre prochaine facture et apporter des modifications à votre plan si nécessaire.",
  plan_usage: 'Utilisation du plan',
  plan_cycle: "Cycle du plan: {{period}}. L'utilisation est renouvelée le {{renewDate}}.",
  next_bill: 'Votre prochaine facture',
  next_bill_hint: 'Pour en savoir plus sur le calcul, veuillez vous référer à cet <a>article</a>.',
  next_bill_tip:
    'Les prix affichés ici sont hors taxes et peuvent être soumis à un léger délai de mise à jour. Le montant des taxes sera calculé en fonction des informations que vous fournissez et des exigences réglementaires locales, et sera indiqué sur vos factures.',
  manage_payment: 'Gérer le Paiement',
  overfill_quota_warning:
    'Vous avez atteint votre limite de quota. Pour éviter tout problème, passez à un plan supérieur.',
  upgrade_pro: 'Passer au Plan Professionnel',
  update_payment: 'Mettre à jour le paiement',
  payment_error:
    'Problème de paiement détecté. Impossible de traiter ${{price, number}} pour le cycle précédent. Mettez à jour le paiement pour éviter la suspension du service Logto.',
  downgrade: 'Passer à un Plan Inférieur',
  current: 'Actuel',
  upgrade: 'Mettre à niveau',
  quota_table,
  billing_history: {
    invoice_column: 'Factures',
    status_column: 'Statut',
    amount_column: 'Montant',
    invoice_created_date_column: 'Date de création de la facture',
    invoice_status: {
      void: 'Annulée',
      paid: 'Payée',
      open: 'Ouverte',
      uncollectible: 'En souffrance',
    },
  },
  quota_item,
  cancel_feedback_modal: {
    title: 'Désolé de vous voir partir',
    description:
      'Votre abonnement a été annulé. Vos retours nous aident à améliorer Logto. Nous lisons chaque réponse.',
    before_cancel_title: "Avant d'annuler",
    before_cancel_description:
      'Vos retours nous aident à améliorer Logto. Nous lisons chaque réponse.',
    what_made_you_cancel: "Qu'est-ce qui vous a poussé à annuler?",
    how_to_reconsider: "Que pourrions-nous faire pour vous faire changer d'avis?",
  },
  downgrade_modal: {
    messaging_credits:
      'Votre crédit de messagerie de {{balance}} n’expire pas. Vous pourrez le réutiliser en repassant à Pro. Le remboursement n’est pas automatique. Contactez l’assistance pour le demander.',
    title: 'Êtes-vous sûr de vouloir passer à un Plan Inférieur?',
    description:
      "Si vous choisissez de passer au <targetName/> , notez que vous n'aurez plus accès aux quotas et fonctionnalités qui se trouvaient auparavant dans <currentName/>. ",
    before: 'Avant: <name/>',
    after: 'Après: <name />',
    downgrade: 'Passer à un Plan Inférieur',
  },
  not_eligible_modal: {
    downgrade_title: "Vous n'êtes pas éligible pour une rétrogradation",
    downgrade_description:
      'Assurez-vous de remplir les critères suivants avant de rétrograder vers le plan <name/>.',
    downgrade_help_tip: "Besoin d'aide pour rétrograder ? <a>Contactez-nous</a>.",
    upgrade_title: 'Rappel amical pour nos précieux early adopters',
    upgrade_description:
      'Vous utilisez actuellement plus que ce que <name /> autorise. Logto est désormais officiel, avec des fonctionnalités adaptées à chaque plan. Avant de envisager une mise à niveau vers <name />, assurez-vous de remplir les critères suivants avant de faire la mise à niveau.',
    upgrade_pro_tip: ' Ou envisagez de passer au Plan Pro.',
    upgrade_help_tip: "Besoin d'aide pour la mise à niveau ? <a>Contactez-nous</a>.",
    a_maximum_of: 'Un maximum de <item/>',
  },
  billing_customer_modal: {
    title: 'Choisissez un compte de facturation',
    description:
      'Sélectionnez un compte de facturation existant ou créez-en un nouveau. Vous pouvez modifier les détails de paiement sur la page suivante.',
    account: 'Compte de facturation',
    new_account: 'Nouveau compte de facturation',
    default_account: 'Par défaut',
  },
  upgrade_success: 'Passé avec succès à <name/>',
  downgrade_success: 'Rétrogradé avec succès à <name/>',
  subscription_check_pending:
    "Votre paiement a été effectué. La mise en place de votre abonnement prend plus de temps que d'habitude.",
  no_subscription: 'Aucun abonnement',
  usage,
  token_usage_notification: {
    exceeded:
      'Vous avez dépassé 100 % de votre limite de quota. Les utilisateurs ne pourront plus se connecter correctement. Veuillez mettre à niveau immédiatement pour éviter tout inconvénient.',
    close_to_limit:
      "Vous avez presque atteint votre limite d'utilisation de jetons. Logto cessera d'accorder des jetons si votre utilisation dépasse 100 %. Veuillez mettre à niveau le plan Gratuit pour éviter tout inconvénient.",
    dev_plan_exceeded:
      "Ce locataire a atteint la limite de jetons selon la politique de limite d'entité de Logto.",
  },
};

export default Object.freeze(subscription);
