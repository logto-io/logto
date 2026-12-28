const security = {
  page_title: 'Sécurité',
  title: 'Sécurité',
  subtitle: 'Configurez une protection avancée contre les attaques sophistiquées.',
  tabs: {
    captcha: 'CAPTCHA',
    password_policy: 'Politique de mot de passe',
    blocklist: 'Liste de blocage',
    general: 'Général',
    test_identifiers: 'Identifiants de test',
  },
  bot_protection: {
    title: 'Protection contre les bots',
    description:
      "Activez CAPTCHA pour l'inscription, la connexion et la récupération de mot de passe afin de bloquer les menaces automatisées.",
    captcha: {
      title: 'CAPTCHA',
      placeholder: "Sélectionnez un fournisseur CAPTCHA et configurez l'intégration.",
      add: 'Ajouter un CAPTCHA',
    },
    settings: 'Paramètres',
    enable_captcha: 'Activer CAPTCHA',
    enable_captcha_description:
      "Activer la vérification CAPTCHA pour les processus d'inscription, de connexion et de récupération de mot de passe.",
  },
  create_captcha: {
    setup_captcha: 'Configurer CAPTCHA',
  },
  captcha_providers: {
    recaptcha_enterprise: {
      name: 'reCAPTCHA Enterprise',
      description:
        'La solution CAPTCHA de niveau entreprise de Google qui offre une détection avancée des menaces et des analyses de sécurité détaillées pour protéger votre site Web des activités frauduleuses.',
    },
    turnstile: {
      name: 'Cloudflare Turnstile',
      description:
        "L'alternative CAPTCHA intelligente de Cloudflare qui offre une protection contre les bots non intrusive tout en garantissant une expérience utilisateur fluide sans puzzles visuels.",
    },
    cap: {
      name: 'Cap',
      description:
        'CAPTCHA open source et auto-hébergé basé sur la preuve de travail, sans puzzles visuels ni services tiers, idéal pour les régions où les autres services CAPTCHA sont inaccessibles.',
    },
    geetest: {
      name: 'GeeTest',
      description:
        'CAPTCHA adaptatif GeeTest avec des défis localisés et de bonnes performances en Chine continentale.',
    },
    friendly_captcha: {
      name: 'Friendly Captcha',
      description:
        'CAPTCHA axé sur la confidentialité et conforme au RGPD, basé sur la preuve de travail sans puzzles visuels.',
    },
    fcaptcha: {
      name: 'FCaptcha',
      description:
        'CAPTCHA auto-hébergé qui détecte les robots en arrière-plan sans interrompre les utilisateurs.',
    },
  },
  captcha_details: {
    back_to_security: 'Retour à la sécurité',
    page_title: 'Détails du CAPTCHA',
    check_readme: 'Vérifiez le README',
    options_change_captcha: 'Changer de fournisseur CAPTCHA',
    connection: 'Connexion',
    description: 'Configurez vos connexions captcha.',
    site_key: 'Clé du site',
    secret_key: 'Clé secrète',
    project_id: 'ID du projet',
    domain: 'Domaine (optionnel)',
    domain_placeholder: 'www.google.com (défaut) ou recaptcha.net',
    recaptcha_key_id: 'ID de clé reCAPTCHA',
    recaptcha_api_key: 'Clé API du projet',
    cap_endpoint: 'Point de terminaison Cap',
    cap_endpoint_placeholder: 'https://cap.example.com',
    cap_endpoint_http_notice:
      "Ce point de terminaison utilise HTTP, ce qui ne convient qu'au développement local. Les navigateurs bloquent les requêtes HTTP provenant d'une page de connexion HTTPS, et la clé secrète serait envoyée sans chiffrement. Utilisez HTTPS en production.",
    geetest_captcha_id: 'ID du CAPTCHA',
    geetest_captcha_key: 'Clé du CAPTCHA',
    friendly_captcha_api_key: 'Clé API',
    friendly_captcha_api_endpoint: "Point de terminaison de l'API",
    friendly_captcha_api_endpoint_global: 'Mondial',
    friendly_captcha_api_endpoint_eu: 'UE',
    fcaptcha_endpoint: 'Point de terminaison FCaptcha',
    fcaptcha_endpoint_placeholder: 'https://fcaptcha.example.com',
    fcaptcha_endpoint_error:
      'Saisissez une URL de base HTTP ou HTTPS sans identifiants, paramètres de requête, fragments ni caractères génériques.',
    deletion_description: 'Êtes-vous sûr de vouloir supprimer ce fournisseur CAPTCHA ?',
    captcha_deleted: 'Fournisseur CAPTCHA supprimé avec succès',
    setup_captcha: 'Configurer CAPTCHA',
    mode: 'Mode de vérification',
    mode_invisible: 'Invisible',
    mode_checkbox: 'Case à cocher',
    mode_notice:
      'Le mode de vérification est défini dans les paramètres de votre clé reCAPTCHA dans Google Cloud Console. Changer le mode ici nécessite un type de clé correspondant.',
    score_threshold: 'Seuil de score',
    score_threshold_description:
      "Les scores inférieurs au seuil sont rejetés. 0.0 accepte tout, 1.0 n'accepte que les scores parfaits. La valeur par défaut est 0.5.",
    score_threshold_error: 'Le seuil de score doit être compris entre 0 et 1.',
  },
  password_policy: {
    password_requirements: 'Exigences relatives au mot de passe',
    password_requirements_description:
      "Renforcez les exigences de mot de passe pour vous défendre contre les attaques par bourrage d'identifiants et les attaques de mots de passe faibles.",
    minimum_length: 'Longueur minimale',
    minimum_length_description:
      "NIST suggère d'utiliser <a>au moins 8 caractères</a> pour les produits web.",
    minimum_length_error:
      'La longueur minimale doit être comprise entre {{min}} et {{max}} (inclus).',
    minimum_required_char_types: 'Nombre minimum de types de caractères requis',
    minimum_required_char_types_description:
      'Types de caractères : majuscules (A-Z), minuscules (a-z), chiffres (0-9) et symboles spéciaux ({{symbols}}).',
    password_rejection: 'Rejet du mot de passe',
    compromised_passwords: 'Mots de passe compromis',
    breached_passwords: 'Mots de passe compromis',
    breached_passwords_description:
      'Rejeter les mots de passe précédemment trouvés dans les bases de données de violation.',
    restricted_phrases: 'Restreindre les phrases à faible sécurité',
    restricted_phrases_tooltip:
      'Votre mot de passe devrait éviter ces phrases à moins que vous ne les combiniez avec 3 caractères supplémentaires ou plus.',
    repetitive_or_sequential_characters: 'Caractères répétitifs ou séquentiels',
    repetitive_or_sequential_characters_description: 'Par exemple, "AAAA", "1234" et "abcd".',
    user_information: 'Informations utilisateur',
    user_information_description:
      "Par exemple, adresse e-mail, numéro de téléphone, nom d'utilisateur, etc.",
    custom_words: 'Mots personnalisés',
    custom_words_description:
      'Personnalisez les mots spécifiques au contexte, sans distinction de casse, un par ligne.',
    custom_words_placeholder: 'Nom de votre service, nom de votre entreprise, etc.',
    password_expiration: 'Expiration du mot de passe',
    password_expiration_description:
      "Exiger des utilisateurs qu'ils réinitialisent leur mot de passe après un nombre de jours défini. Les utilisateurs se connectant via SSO ou passkey ne sont pas affectés.",
    enable_password_expiration: "Activer l'expiration du mot de passe",
    enable_password_expiration_description:
      "Exiger des utilisateurs qu'ils réinitialisent périodiquement leur mot de passe. Les utilisateurs existants sans date de changement de mot de passe enregistrée seront évalués à partir de la date d'activation de cette politique.",
    enable_password_expiration_tip:
      'Vous ne pouvez activer l’expiration du mot de passe qu’après avoir configuré au moins une méthode de mot de passe oublié avec un connecteur valide dans l’expérience de connexion.',
    expiration_period: 'Période de validité du mot de passe (jours)',
    expiration_period_description:
      "Nombre de jours pendant lesquels un mot de passe reste valide avant d'expirer.",
    expiration_period_error:
      'La période de validité du mot de passe doit être comprise entre {{min}} et {{max}} jours.',
    password_expiration_recovery_reminder:
      "Certains utilisateurs n'ont peut-être pas d'adresse e-mail ou de numéro de téléphone pour recevoir un code de récupération de mot de passe, et ne pourront donc pas réinitialiser un mot de passe expiré. Exigez une adresse e-mail ou un numéro de téléphone lors de l'inscription pour vous assurer que chaque utilisateur peut récupérer son mot de passe.",
  },
  verification_code_policy: {
    card_title: 'Code de vérification',
    card_description:
      "Configurez la durée d'expiration et le nombre maximal de nouvelles tentatives pour les codes de vérification utilisés dans les flux de connexion, d'inscription et de réinitialisation du mot de passe.",
    managed_sms_notice:
      'Les codes SMS suivent les limites de votre connecteur SMS : validité de {{duration}} et {{attempts}} tentatives au maximum. Ces paramètres ne s’appliquent qu’aux codes envoyés par e-mail.',
    enable: {
      title: 'Personnaliser les paramètres du code de vérification',
      description:
        "Permettre la personnalisation de la durée d'expiration du code de vérification et du nombre maximal de nouvelles tentatives.",
    },
    expiration_duration: {
      title: "Durée d'expiration (secondes)",
      description:
        "La durée en secondes pendant laquelle un code de vérification reste valide après l'envoi.",
      error_message: "La durée d'expiration doit être comprise entre 60 et 3600 secondes.",
    },
    max_retry_attempts: {
      title: 'Nombre maximal de nouvelles tentatives',
      description:
        "Nombre maximal de tentatives de vérification échouées autorisées avant l'invalidation du code.",
      error_message: 'Le nombre maximal de nouvelles tentatives doit être compris entre 1 et 100.',
    },
  },

  test_identifiers: {
    description:
      'Définissez un code de vérification fixe pour des adresses e-mail et des numéros de téléphone précis, par exemple pour les évaluateurs des boutiques d’applications et les tests automatisés. Logto ne leur envoie aucun message. Les codes fixes ne sont pas acceptés pour la MFA.',
    warning:
      'Toute personne connaissant le code peut se connecter au compte correspondant. Ajoutez uniquement des identifiants de comptes créés pour les tests et supprimez-les lorsqu’ils ne sont plus nécessaires.',
    identifier: 'Adresse e-mail ou numéro de téléphone avec indicatif pays',
    code: 'Code à 6 chiffres',
    expires_at: 'Date d’expiration (facultatif)',
    add: 'Ajouter un identifiant de test',
    identifier_error: 'Saisissez une adresse e-mail ou un numéro de téléphone valide.',
    duplicate_error: 'Cet identifiant a déjà été ajouté.',
    code_error: 'Le code doit comporter 6 chiffres.',
  },
  sentinel_policy: {
    card_title: 'Verrouillage des identifiants',
    card_description:
      "Le verrouillage est disponible pour tous les utilisateurs avec les paramètres par défaut, mais vous pouvez le personnaliser pour un meilleur contrôle.\n\nVerrouillez temporairement un identifiant après plusieurs tentatives d'authentification échouées (par exemple, mot de passe incorrect ou code de vérification consécutifs) pour empêcher l'accès par force brute.",
    enable_sentinel_policy: {
      title: "Personnaliser l'expérience de verrouillage",
      description:
        'Permettre la personnalisation des tentatives de connexion échouées maximales avant le verrouillage, la durée du verrouillage, et le déverrouillage manuel immédiat.',
    },
    max_attempts: {
      title: 'Tentatives échouées maximum',
      description:
        'Verrouiller temporairement un identifiant après avoir atteint le nombre maximum de tentatives de connexion échouées en une heure.',
      error_message: 'Les tentatives échouées maximum doivent être supérieures à 0.',
    },
    lockout_duration: {
      title: 'Durée du verrouillage (minutes)',
      description:
        'Bloquez les connexions pendant une période après avoir dépassé la limite des tentatives échouées.',
      error_message: "La durée du verrouillage doit être d'au moins 1 minute.",
    },
    manual_unlock: {
      title: 'Déverrouillage manuel',
      description:
        'Déverrouillez les utilisateurs immédiatement en confirmant leur identité et en entrant leur identifiant ou ID utilisateur.',
      unblock_by_identifiers: 'Débloquer par identifiant ou ID utilisateur',
      modal_description_1:
        "Un identifiant ou ID utilisateur a été temporairement verrouillé en raison de plusieurs tentatives échouées de connexion/inscription ou de vérification de sécurité. Pour protéger la sécurité, l'accès sera automatiquement restauré après la durée du verrouillage.",
      modal_description_2:
        "Déverrouillez manuellement uniquement si vous avez confirmé l'identité de l'utilisateur et vous êtes assuré qu'il n'y a pas de tentatives d'accès non autorisées.",
      placeholder:
        "Saisissez les identifiants ou ID utilisateur (adresse e-mail / numéro de téléphone / nom d'utilisateur / ID utilisateur)",
      confirm_button_text: 'Déverrouiller maintenant',
      success_toast: 'Déverrouillé avec succès',
      duplicate_identifier_error: 'Identifiant ou ID utilisateur déjà ajouté',
      empty_identifier_error: 'Veuillez saisir au moins un identifiant ou ID utilisateur',
    },
  },
  blocklist: {
    card_title: "Liste de blocage d'email",
    card_description:
      "Prenez le contrôle de votre base d'utilisateurs en bloquant les adresses e-mail à haut risque ou indésirables.",
    custom_email_allowlist: {
      title: 'Autoriser des adresses e-mail personnalisées',
      description:
        'Ajoutez des règles pour autoriser uniquement certains domaines, adresses e-mail ou modèles avec joker pour les nouvelles inscriptions et les e-mails récemment liés. Exemples : bar@example.com, @example.com, foo*@example.com, *@example.com. Les domaines gmail.com et googlemail.com sont traités comme équivalents et les points de la partie locale sont ignorés, donc foo.bar@gmail.com correspond à foobar@googlemail.com.',
      placeholder: 'Saisissez une adresse e-mail, un domaine ou un modèle avec joker',
      duplicate_error: 'L’adresse e-mail, le domaine ou le modèle avec joker a déjà été ajouté',
      invalid_format_error:
        'Doit être une adresse e-mail valide (bar@example.com), un domaine (@example.com) ou un modèle avec joker (foo*@example.com, *@example.com)',
      warnings: {
        identical_entries:
          'Certaines entrées de la liste d’autorisation existent aussi dans les règles de blocage. Les e-mails correspondants peuvent toujours être bloqués.',
        blocked_exact_email:
          'Certains e-mails exacts de la liste d’autorisation correspondent à une règle de blocage. Les e-mails correspondants peuvent toujours être bloqués.',
        blocked_subaddressing:
          'Certaines entrées de la liste d’autorisation contiennent un signe plus (+), mais le sous-adressage e-mail est bloqué.',
        effectively_unusable:
          'D’après ces vérifications, la liste d’autorisation actuelle peut ne laisser passer aucun nouvel e-mail.',
      },
    },
    disposable_email: {
      title: 'Bloquer les adresses e-mail temporaires',
      description:
        "Activez pour rejeter toute tentative d'inscription utilisant une adresse e-mail jetable, ce qui peut prévenir le spam et améliorer la qualité des utilisateurs.",
    },
    email_subaddressing: {
      title: 'Bloquer le sous-adressage des e-mails',
      description:
        "Activez pour rejeter toute tentative d'inscription utilisant des sous-adresses e-mail avec un signe plus (+) et des caractères supplémentaires (par exemple, user+alias@foo.com).",
    },
    custom_email_address: {
      title: 'Bloquer les adresses e-mail personnalisées',
      description:
        "Ajoutez des règles pour empêcher certains domaines, adresses e-mail ou modèles avec joker de s'inscrire ou de se lier via l'interface utilisateur. Exemples : bar@example.com, @example.com, foo*@example.com, *@example.com. Les domaines gmail.com et googlemail.com sont traités comme équivalents et les points de la partie locale sont ignorés, donc foo.bar@gmail.com correspond à foobar@googlemail.com.",
      placeholder: 'Saisissez une adresse e-mail, un domaine ou un modèle avec joker',
      duplicate_error:
        "L'adresse e-mail, le domaine ou le modèle d'adresse e-mail avec joker a déjà été ajouté",
      invalid_format_error:
        "Doit être une adresse e-mail valide (bar@example.com), un domaine (@example.com) ou un modèle d'adresse e-mail avec joker (foo*@example.com, *@example.com)",
    },
  },
};

export default Object.freeze(security);
