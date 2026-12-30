/* eslint-disable max-lines -- Locale catalog mirrors the complete Account Center phrase schema. */
const account_center = {
  home: {
    title: 'Page introuvable',
    description: "Cette page n'est pas disponible.",
  },
  page: {
    title: 'Compte',
    security_title: 'Sécurité',
    security_description:
      "Modifiez ici les paramètres de votre compte afin d'en garantir la sécurité.",
    profile_title: 'Informations personnelles',
    profile_description: 'Changez vos informations personnelles ici.',
    sidebar_personal_info: 'Informations personnelles',
    sidebar_security: 'Sécurité',
    sidebar_sessions: 'Sessions',
    support: 'Assistance',
    user_menu: 'Menu utilisateur',
    sign_out: 'Se déconnecter',
  },
  verification: {
    error_send_failed: "Échec de l'envoi du code de vérification. Veuillez réessayer plus tard.",
    error_invalid_code: 'Le code de vérification est invalide ou a expiré.',
    error_verify_failed: 'Échec de la vérification. Veuillez saisir le code à nouveau.',
    step_up_not_completed:
      "La vérification d'identité n'a pas été effectuée. Aucune modification n'a été apportée à votre compte.",
  },
  email: {
    title: "Lier l'e-mail",
    description: 'Liez votre e-mail pour vous connecter ou faciliter la récupération du compte.',
    verification_title: 'Saisissez le code de vérification par e-mail',
    verification_description:
      'Le code de vérification a été envoyé à votre e-mail {{email_address}}.',
    success: 'E-mail principal lié avec succès.',
  },
  phone: {
    title: 'Lier le numéro de téléphone',
    description:
      'Liez votre numéro de téléphone pour vous connecter ou faciliter la récupération du compte.',
    verification_title: 'Saisissez le code de vérification SMS',
    verification_description:
      'Le code de vérification a été envoyé sur votre téléphone {{phone_number}}.',
    success: 'Téléphone principal lié avec succès.',
  },
  username: {
    title: "Définir le nom d'utilisateur",
    description:
      "Le nom d'utilisateur doit contenir uniquement des lettres, des chiffres et des tirets bas.",
    policy_description: '{{requirements}}',
    success: "Nom d'utilisateur mis à jour avec succès.",
  },
  security: {
    add: 'Ajouter',
    change: 'Modifier',
    remove: 'Supprimer',
    not_set: 'Non défini',
    social_sign_in: 'Connexion sociale',
    social_not_linked: 'Non lié',
    email_phone: 'E-mail / Téléphone',
    email: 'E-mail',
    phone: 'Téléphone',
    password: 'Mot de passe',
    configured: 'Configuré',
    not_configured: 'Non configuré',
    two_step_verification: 'Vérification en deux étapes',
    authenticator_app: "Application d'authentification",
    passkeys: 'Passkeys',
    backup_codes: 'Codes de secours',
    email_verification_code: 'Code de vérification par e-mail',
    phone_verification_code: 'Code de vérification par téléphone',
    passkeys_count_one: '{{count}} passkey',
    passkeys_count_few: '{{count}} passkeys',
    passkeys_count_other: '{{count}} passkeys',
    backup_codes_count_one: '{{count}} code restant',
    backup_codes_count_few: '{{count}} codes restants',
    backup_codes_count_other: '{{count}} codes restants',
    manage: 'Gérer',
    turn_on_2_step_verification_description:
      'Ajoutez une couche de sécurité supplémentaire. Vous serez invité à effectuer une deuxième étape de vérification lors de la connexion.',
    two_step_verification_incomplete_description:
      'La vérification en deux étapes est activée, mais pas encore effective.',
    two_step_verification_off_description:
      'Votre préférence pour la vérification en deux étapes est désactivée. Une vérification supplémentaire peut toujours être exigée par les politiques de sécurité.',
    turn_off_2_step_verification: 'Désactiver la vérification en deux étapes',
    turn_off_2_step_verification_description:
      'La désactivation de la vérification en deux étapes supprimera la couche de protection supplémentaire de votre compte lors de la connexion. Êtes-vous sûr de vouloir continuer ?',
    disable_2_step_verification: 'Désactiver',
    no_verification_method_warning:
      'Configuration incomplète. Ajoutez une méthode de vérification ci-dessous pour terminer la configuration de la vérification en deux étapes.',
    two_step_verification_load_failed:
      'Impossible de charger les paramètres de vérification en deux étapes. Veuillez réessayer.',
    two_step_verification_retry: 'Réessayer',
    passkey_sign_in_prompt: 'Inviter à configurer un passkey',
    passkey_sign_in_prompt_description:
      'Lorsque cette option est activée, il vous sera demandé de configurer un passkey pour une connexion plus rapide et plus sécurisée.',
    account_removal: 'Suppression du compte',
    delete_your_account: 'Supprimez votre compte',
    delete_account: 'Supprimer le compte',
    remove_username_confirmation_title: "Supprimer le nom d'utilisateur",
    remove_username_confirmation_description:
      "Une fois supprimé, vous ne pourrez plus vous connecter avec ce nom d'utilisateur. Êtes-vous sûr de vouloir continuer ?",
    remove_email_confirmation_title: "Supprimer l'adresse e-mail",
    remove_email_confirmation_description:
      'Une fois supprimée, vous ne pourrez plus vous connecter avec cette adresse e-mail. Êtes-vous sûr de vouloir continuer ?',
    remove_phone_confirmation_title: 'Supprimer le numéro de téléphone',
    remove_phone_confirmation_description:
      'Une fois supprimé, vous ne pourrez plus vous connecter avec ce numéro de téléphone. Êtes-vous sûr de vouloir continuer ?',
    email_removed: "L'adresse e-mail a été supprimée avec succès.",
    phone_removed: 'Le numéro de téléphone a été supprimé avec succès.',
    username_removed: "Le nom d'utilisateur a été supprimé avec succès.",
    remove_email_verification_code_confirmation_title:
      'Supprimer le code de vérification par e-mail',
    remove_email_verification_code_confirmation_description:
      "Vous ne recevrez plus de codes de vérification en deux étapes à cette adresse e-mail. L'adresse e-mail reste associée à votre compte.",
    remove_phone_verification_code_confirmation_title:
      'Supprimer le code de vérification par téléphone',
    remove_phone_verification_code_confirmation_description:
      'Vous ne recevrez plus de codes de vérification en deux étapes à ce numéro de téléphone. Le numéro de téléphone reste associé à votre compte.',
    trusted_devices: {
      title: 'Appareils de confiance MFA',
      current_device: 'Appareil actuel',
      expires_on: 'Expire le {{date}}',
      unknown_location: 'Emplacement inconnu',
      remove: 'Supprimer',
      removed: "L'appareil de confiance a été supprimé.",
      loading: 'Chargement...',
      empty: 'Aucun appareil de confiance.',
      load_failed: 'Impossible de charger les appareils de confiance. Veuillez réessayer.',
      retry: 'Réessayer',
      remove_confirmation_title: "Supprimer l'appareil de confiance ?",
      remove_confirmation_description:
        'Vous devrez à nouveau effectuer la MFA sur cet appareil lors de votre prochaine connexion. Votre session actuelle restera active.',
    },
    personal_access_tokens: {
      title: "Jetons d'accès personnel",
      description:
        "Utilisez des jetons d'accès personnels pour vous authentifier auprès des API en votre nom. Ils restent actifs jusqu'à leur expiration ou leur révocation, même si vous vous déconnectez ou modifiez votre mot de passe.",
      create: 'Créer un nouveau jeton',
      created_at: 'Créé le {{date}}',
      expires_on: 'Expire le {{date}}',
      expired_on: 'Expiré le {{date}}',
      expired: 'Expiré',
      never_expires: "N'expire jamais",
      never_expires_warning:
        "Ce jeton n'a pas de date d'expiration. Pour plus de sécurité, créez un nouveau jeton avec une date d'expiration et révoquez celui-ci.",
      rename: 'Renommer',
      revoke: 'Révoquer',
      loading: 'Chargement...',
      empty: "Aucun jeton d'accès personnel.",
      load_failed: "Échec du chargement des jetons d'accès personnel. Veuillez réessayer.",
      retry: 'Réessayer',
      create_modal_title: "Créer un jeton d'accès personnel",
      create_modal_description:
        "Donnez un nom descriptif à votre jeton et choisissez une période d'expiration.",
      token_name: 'Nom du jeton',
      token_name_placeholder: 'Mon jeton',
      expiration: 'Expiration',
      expiration_days: '{{count}} jours',
      created_modal_title: "Jeton d'accès personnel créé",
      show_once_warning:
        'Vous ne pourrez plus revoir ce jeton. Copiez-le maintenant et conservez-le en lieu sûr.',
      copied: "Jeton d'accès personnel copié.",
      rename_modal_title: "Renommer le jeton d'accès personnel",
      rename_modal_description: "Saisissez un nouveau nom pour ce jeton d'accès personnel.",
      renamed: "Jeton d'accès personnel renommé avec succès.",
      revoke_confirmation_title: "Révoquer le jeton d'accès personnel ?",
      revoke_confirmation_description:
        'Toutes les applications ou scripts utilisant « {{name}} » perdront immédiatement leur accès. Voulez-vous vraiment continuer ?',
      revoked: "Jeton d'accès personnel révoqué avec succès.",
    },
  },
  social: {
    linked: '{{connector}} a été lié avec succès.',
    not_enabled:
      "Cette méthode de connexion sociale n'est pas activée. Veuillez contacter votre administrateur pour obtenir de l'aide.",
    removed: '{{connector}} a été supprimé avec succès.',
    remove_confirmation_title: 'Supprimer le compte social',
    remove_confirmation_description:
      "Si vous supprimez {{connector}}, vous ne pourrez peut-être plus vous connecter avec ce compte avant de l'ajouter à nouveau.",
  },
  password: {
    title: 'Définir le mot de passe',
    description: 'Créez un nouveau mot de passe pour sécuriser votre compte.',
    success: 'Mot de passe mis à jour avec succès.',
  },
  code_verification: {
    send: 'Envoyer le code de vérification',
    resend: 'Pas encore reçu ? <a>Renvoyer le code de vérification</a>',
    resend_countdown: 'Pas encore reçu ? Renvoyez après {{seconds}} s.',
  },
  email_verification: {
    email_label: 'Adresse e-mail',
  },
  phone_verification: {
    phone_label: 'Numéro de téléphone',
  },
  mfa: {
    totp_already_added:
      "Vous avez déjà ajouté une application d'authentification. Veuillez d'abord supprimer celle qui existe.",
    totp_not_enabled:
      "L'application d'authentification OTP n'est pas activée. Veuillez contacter votre administrateur pour obtenir de l'aide.",
    backup_code_already_added:
      "Vous avez déjà des codes de secours actifs. Veuillez les utiliser ou les supprimer avant d'en générer de nouveaux.",
    backup_code_not_enabled:
      "Le code de secours n'est pas activé. Veuillez contacter votre administrateur pour obtenir de l'aide.",
    backup_code_requires_other_mfa:
      "Les codes de secours nécessitent qu'une autre méthode MFA soit d'abord configurée.",
    passkey_not_enabled:
      "Passkey n'est pas activé. Veuillez contacter votre administrateur pour obtenir de l'aide.",
    passkey_already_registered:
      'Ce passkey est déjà enregistré sur votre compte. Veuillez utiliser un autre authentificateur.',
  },
  update_success: {
    default: {
      title: 'Mis à jour !',
      description: 'Vos informations ont été mises à jour.',
    },
    email: {
      title: 'E-mail mis à jour !',
      description: 'Votre adresse e-mail a été mise à jour avec succès.',
    },
    phone: {
      title: 'Numéro de téléphone mis à jour !',
      description: 'Votre numéro de téléphone a été mis à jour avec succès.',
    },
    username: {
      title: "Nom d'utilisateur modifié !",
      description: "Votre nom d'utilisateur a été mis à jour avec succès.",
    },
    password: {
      title: 'Mot de passe modifié !',
      description: 'Votre mot de passe a été mis à jour avec succès.',
    },
    totp: {
      title: "Application d'authentification ajoutée !",
      description: "Votre application d'authentification a été liée avec succès à votre compte.",
    },
    totp_replaced: {
      title: "Application d'authentification remplacée !",
      description: "Votre application d'authentification a été remplacée avec succès.",
    },
    backup_code: {
      title: 'Codes de secours générés !',
      description: 'Vos codes de secours ont été enregistrés. Conservez-les en lieu sûr.',
    },
    passkey: {
      title: 'Passkey ajouté !',
      description: 'Votre passkey a été lié avec succès à votre compte.',
    },
    social: {
      title: 'Compte social lié !',
      description: 'Votre compte social a été lié avec succès.',
    },
  },
  backup_code: {
    title: 'Codes de secours',
    description:
      "Vous pouvez utiliser l'un de ces codes de secours pour accéder à votre compte si vous rencontrez des problèmes lors de la vérification en deux étapes. Chaque code ne peut être utilisé qu'une seule fois.",
    copy_hint: 'Assurez-vous de les copier et de les conserver dans un endroit sûr.',
    generate_new_title: 'Générer de nouveaux codes de secours',
    generate_new: 'Générer de nouveaux codes de secours',
  },
  passkey: {
    title: 'Passkeys',
    added: 'Ajouté : {{date}}',
    last_used: 'Dernière utilisation : {{date}}',
    never_used: 'Jamais',
    unnamed: 'Passkey sans nom',
    renamed: 'Passkey renommé avec succès.',
    deleted: 'Passkey supprimé avec succès.',
    add_another_title: 'Ajouter un autre passkey',
    add_another_description:
      "Enregistrez votre passkey à l'aide de la biométrie de l'appareil, des clés de sécurité (ex. YubiKey) ou d'autres méthodes disponibles.",
    add_passkey: 'Ajouter un passkey',
    delete_confirmation_title: 'Supprimer votre passkey',
    delete_confirmation_description:
      "Si vous supprimez ce passkey, vous ne pourrez plus l'utiliser pour vous vérifier.",
    rename_passkey: 'Renommer le passkey',
    rename_description: 'Entrez un nouveau nom pour ce passkey.',
    name_this_passkey: "Nommer ce passkey de l'appareil",
    name_passkey_description:
      "Vous avez vérifié cet appareil avec succès pour l'authentification en deux étapes. Personnalisez le nom pour le reconnaître si vous avez plusieurs clés.",
    name_input_label: 'Nom',
  },
  sessions: {
    page_title: 'Sessions',
    page_description: 'Gérez vos sessions actives et les applications tierces autorisées.',
    title: 'Sessions',
    current_session: 'Session actuelle',
    signed_in_at: 'Connecté le {{date}}',
    revoke_session: 'Déconnecter',
    revoke_session_title: 'Déconnecter la session',
    revoke_session_description:
      'Cela déconnectera la session et révoquera tous les accès associés. Êtes-vous sûr de vouloir continuer ?',
    no_other_sessions: 'Aucune autre session active.',
    loading: 'Chargement...',
    third_party_apps_title: 'Applications tierces',
    no_third_party_apps: 'Aucune application tierce autorisée.',
    third_party_apps_load_failed:
      'Impossible de charger les applications tierces. Veuillez réessayer.',
    granted_at: 'Autorisé le {{date}}',
    no_active_device_authorizations: 'Aucune autorisation active sur les appareils',
    organizations: 'Organisations :',
    show_more: 'Afficher {{count}} de plus',
    show_less: 'Afficher moins',
    revoke_access: 'Révoquer l’accès',
    revoke_access_title: 'Révoquer l’accès ?',
    revoke_access_label: 'Révoquer l’accès de {{app}} à {{organization}}',
    revoke_access_description:
      '{{app}} perdra l’accès à {{organization}} sur tous les appareils. Votre adhésion et les accès accordés à votre compte personnel ou à d’autres organisations ne changeront pas.',
    revoke_all: 'Révoquer tous les accès',
    revoke_all_title: 'Révoquer tous les accès ?',
    revoke_all_description:
      '{{app}} perdra l’accès à votre compte sur tous les appareils et toutes les autorisations d’organisation de cette application seront supprimées. Votre session restera ouverte. Pour rétablir l’accès, vous devrez à nouveau autoriser l’application.',
    revoke_personal_description:
      '{{app}} perdra l’accès à votre compte sur tous les appareils. Votre session restera ouverte. Pour rétablir l’accès, vous devrez à nouveau autoriser l’application.',
    revoke_organizations_description:
      'Toutes les autorisations d’accès aux organisations accordées à {{app}} seront supprimées : {{organizations}}. Pour rétablir l’accès, vous devrez à nouveau autoriser l’application.',
    token_warning: 'Les jetons d’accès déjà émis peuvent rester valides jusqu’à leur expiration.',
    dynamic_app: 'Application dynamique',
    client_id: 'ID client : {{clientId}}',
    revoke_grant: 'Supprimer',
    revoke_grant_title: "Supprimer l'accès de l'application tierce",
    revoke_grant_description:
      "Cela révoquera l'accès accordé à cette application. Les jetons d'accès déjà émis peuvent rester valides jusqu'à leur expiration. Êtes-vous sûr de vouloir continuer ?",
    revoke_grant_failed: 'Échec de la révocation de certaines autorisations. Veuillez réessayer.',
  },
};

export default Object.freeze(account_center);
/* eslint-enable max-lines */
