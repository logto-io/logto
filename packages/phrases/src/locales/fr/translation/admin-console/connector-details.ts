const connector_details = {
  page_title: 'Détails du connecteur',
  back_to_connectors: 'Retour à Connecteurs',
  check_readme: 'Vérifier le README',
  settings: 'Paramètres généraux',
  settings_description:
    'Intégrez des fournisseurs tiers pour une connexion sociale rapide et un lien de compte social',
  setting_description_with_token_storage_supported:
    "Intégrez des fournisseurs tiers pour une connexion sociale rapide, un lien de compte social, et un accès à l'API.",
  email_connector_settings_description:
    'Intégrez votre fournisseur de services de messagerie pour permettre une inscription et une connexion par e-mail sans mot de passe pour les utilisateurs finaux.',
  email_sync: {
    label: 'Désactiver la synchronisation de l’adresse e-mail',
    description:
      'Activez cette option pour ne plus synchroniser l’adresse e-mail du fournisseur avec le profil utilisateur.',
    tips: {
      'amazon-universal':
        'Amazon ne précise pas si le champ « email » a été vérifié. Si la synchronisation est désactivée, l’adresse reste uniquement dans « rawData ».',
      'azuread-universal':
        'Microsoft Graph ne précise pas si l’attribut « mail » a été vérifié. Un administrateur de l’annuaire peut y saisir n’importe quelle adresse. Si la synchronisation est désactivée, l’adresse reste uniquement dans « rawData ».',
      'dingtalk-web':
        'DingTalk ne précise pas si le champ « email » a été vérifié. Si la synchronisation est désactivée, l’adresse reste uniquement dans « rawData ».',
      'facebook-universal':
        'Facebook ne précise pas si le champ « email » a été vérifié. Si la synchronisation est désactivée, l’adresse reste uniquement dans « rawData ».',
      'feishu-web':
        'Feishu ne précise pas si le champ « email » a été vérifié. Un administrateur du locataire importe cette adresse comme coordonnée. Si la synchronisation est désactivée, l’adresse reste uniquement dans « rawData ».',
      'naver-universal':
        'Naver ne précise pas si le champ « email » a été vérifié. L’utilisateur peut indiquer une adresse externe. Si la synchronisation est désactivée, l’adresse reste uniquement dans « rawData ».',
      'wecom-universal':
        'WeCom ne précise pas si le champ « email » a été vérifié. Un administrateur ou la synchronisation des contacts peut modifier cette adresse. Si la synchronisation est désactivée, l’adresse reste uniquement dans « rawData ».',
      oauth2:
        'OAuth 2.0 ne prévoit aucun moyen standard d’indiquer si l’adresse associée à « email » depuis le point de terminaison des informations utilisateur a été vérifiée. Si la synchronisation est désactivée, l’adresse reste uniquement dans « rawData ».',
      saml: 'SAML ne prévoit aucun moyen standard d’indiquer si l’attribut associé à « email » dans le mappage du profil (Profile Mapping) a été vérifié. Si la synchronisation est désactivée, l’adresse est exclue du profil synchronisé.',
    },
  },
  email_sync_warning:
    'La synchronisation des adresses e-mail est activée. Logto peut associer des comptes par adresse e-mail. Assurez-vous que le fournisseur vérifie que les adresses e-mail appartiennent bien aux utilisateurs.',
  parameter_configuration: 'Configuration des paramètres',
  test_connection: 'Test',
  save_error_empty_config: 'Veuillez entrer la configuration',
  send: 'Envoyer',
  send_error_invalid_format: 'Entrée non valide',
  edit_config_label: 'Entrez votre json ici',
  test_email_sender: 'Testez votre connecteur Email',
  test_sms_sender: 'Testez votre connecteur SMS',
  test_email_placeholder: 'john.doe@example.com',
  test_sms_placeholder: '+33 6 12 34 56 78',
  test_message_sent: 'Message de test envoyé',
  test_sender_description:
    'Logto utilise le modèle "Generic" pour les tests. Tu recevras un message si ton connecteur est correctement configuré.',
  options_change_email: 'Modifier le connecteur Email',
  options_change_sms: 'Changer le connecteur SMS',
  connector_deleted: 'Le connecteur a été supprimé avec succès',
  type_email: 'Connecteur Email',
  type_sms: 'Connecteur SMS',
  type_social: 'Connecteur Social',
  in_used_social_deletion_description:
    'Ce connecteur est utilisé dans votre expérience de connexion. En le supprimant, l’expérience de connexion de <name/> sera supprimée dans les paramètres de l’expérience de connexion. Vous devrez le reconfigurer si vous décidez de l’ajouter à nouveau.',
  in_used_passwordless_deletion_description:
    'Cet {{name}} est utilisé dans votre expérience de connexion. En le supprimant, votre expérience de connexion ne fonctionnera pas correctement tant que vous n’aurez pas résolu le conflit. Vous devrez le reconfigurer si vous décidez de l’ajouter à nouveau.',
  deletion_description:
    "Vous supprimez ce connecteur. Il ne peut pas être annulé et vous devrez le reconfigurer si vous décidez de l'ajouter à nouveau.",
  logto_email: {
    total_email_sent: 'Total email envoyé: {{value, number}}',
    total_email_sent_tip:
      "Logto utilise SendGrid pour une livraison sécurisée et stable des emails intégrés. C'est totalement gratuit. <a>En savoir plus</a>",
    hosted_email_usage: {
      daily: 'Quotidien <value>{{usage, number}}</value> / {{limit, number}}',
      daily_unlimited: 'Quotidien <value>{{usage, number}}</value>',
      monthly: 'Mensuel <value>{{usage, number}}</value> / {{limit, number}}',
      monthly_unlimited: 'Mensuel <value>{{usage, number}}</value>',
      tip: "Les forfaits Free et Development incluent des limites quotidiennes et mensuelles pour le service d'e-mail intégré.",
      email: 'E-mails intégrés',
      count_only: 'Aucun frais de dépassement',
      billing_starts:
        'Les dépassements seront facturés dès le premier cycle commençant le {{date}} ou après.',
      rate: '{{rate}} pour 1 000 e-mails supplémentaires',
      overage: 'Dépassement : {{cost}}',
      banner: {
        low_balance:
          'Votre quota d’e-mails est presque épuisé. <wallet>Rechargez votre solde</wallet> pour continuer les envois.',
        insufficient_balance:
          'L’envoi d’e-mails intégrés est suspendu. <wallet>Rechargez votre solde</wallet> pour envoyer plus d’e-mails.',
        spend_limit:
          'L’envoi d’e-mails intégrés est suspendu. <wallet>Vérifiez le plafond de dépenses quotidien pour les e-mails</wallet>.',
        approaching_both:
          'Votre quota d’e-mails est presque épuisé. <wallet>Rechargez votre solde et augmentez le plafond de dépenses quotidien pour les e-mails</wallet> pour continuer les envois une fois le quota épuisé.',
        blocked_by_both:
          'L’envoi d’e-mails intégrés est suspendu. <wallet>Rechargez votre solde et augmentez le plafond de dépenses quotidien pour les e-mails</wallet> pour reprendre les envois.',
        approaching:
          "Vous approchez de la limite d'envoi de votre service d'e-mail intégré Logto. <provider>Connectez votre propre fournisseur d'email</provider> ou <upgrade>mettez à niveau votre forfait</upgrade> pour continuer à utiliser le service d'e-mail intégré Logto.",
        reached:
          "Vous avez atteint la limite d'envoi de votre service d'e-mail intégré Logto, ce qui peut interrompre les emails de connexion. <provider>Connectez votre propre fournisseur d'email</provider> ou <upgrade>mettez à niveau votre forfait</upgrade> pour continuer à utiliser le service d'e-mail intégré Logto.",
      },
    },
    email_template_title: 'Modèle d’email',
    template_description:
      'L’email intégré utilise des modèles par défaut pour une livraison transparente des emails de vérification. Aucune configuration n’est requise et vous pouvez personnaliser les informations de base de la marque.',
    template_description_link_text: 'Voir les modèles',
    description_action_text: 'Voir les modèles',
    from_email_field: 'Email de l’expéditeur',
    sender_name_field: "Nom de l'expéditeur",
    sender_name_tip:
      'Personnalisez le nom de l’expéditeur pour les emails. Si vous le laissez vide, "Verification" sera utilisé comme nom par défaut.',
    sender_name_placeholder: 'Votre nom d’expéditeur',
    company_information_field: 'Informations sur la société',
    company_information_description:
      "Affichez le nom de votre entreprise, votre adresse ou votre code postal en bas des emails pour renforcer l'authenticité.",
    company_information_placeholder: 'Les informations de base de votre entreprise',
    email_logo_field: "Logo de l'email",
    email_logo_tip:
      'Affichez le logo de votre marque en haut des emails. Utilisez la même image pour le mode clair et le mode sombre.',
    urls_not_allowed: 'Les URLs ne sont pas autorisées',
    test_notes: 'Logto utilise le modèle "Generic" pour les tests.',
  },
  google_one_tap: {
    title: 'Google One Tap',
    description:
      'Google One Tap est un moyen sécurisé et facile pour les utilisateurs de se connecter à votre site web.',
    enable_google_one_tap: 'Activer Google One Tap',
    enable_google_one_tap_description:
      "Activez Google One Tap dans votre expérience de connexion : Permettez aux utilisateurs de s'inscrire ou de se connecter rapidement avec leur compte Google s'ils sont déjà connectés sur leur appareil.",
    configure_google_one_tap: 'Configurer Google One Tap',
    auto_select: 'Sélection automatique des identifiants si possible',
    close_on_tap_outside: "Annuler l'invite si l'utilisateur clique/tape en dehors",
    itp_support: 'Activer <a>UX One Tap amélioré sur les navigateurs ITP</a>',
  },
  sign_in_experience: {
    in_use: 'Activé pour la connexion',
    not_in_use: 'Désactivé pour la connexion',
  },
  email_logs: {
    title: "Journaux d'e-mails",
    time: 'Heure',
    recipient: 'Destinataire',
    recipient_placeholder: 'Rechercher par adresse complète du destinataire',
    template_type: 'Type de modèle',
    status: 'Statut',
    status_sent: 'Envoyé',
    status_failed: 'Échoué',
    language_tag: 'Langue',
    provider_message_id: 'ID du message du fournisseur',
    previous_page: 'Précédent',
    next_page: 'Suivant',
  },
};

export default Object.freeze(connector_details);
