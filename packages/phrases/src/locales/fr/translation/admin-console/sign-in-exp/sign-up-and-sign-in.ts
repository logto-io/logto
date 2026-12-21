const sign_up_and_sign_in = {
  identifiers_email: 'Adresse e-mail',
  identifiers_phone: 'Numéro de téléphone',
  identifiers_username: 'Nom d’utilisateur',
  identifiers_email_or_sms: 'Adresse e-mail ou numéro de téléphone',
  identifiers_none: 'Non applicable',
  and: 'et',
  or: 'ou',
  sign_up: {
    title: 'INSCRIPTION',
    sign_up_identifier: "Identificateur d'inscription",
    identifier_description:
      "Tous les identifiants d'inscription sélectionnés sont requis lors de la création d'un nouveau compte.",
    sign_up_authentication: "Paramètres d'authentification pour l'inscription",
    verification_tip:
      "Les utilisateurs doivent vérifier l'adresse e-mail ou le numéro de téléphone que vous avez configuré en entrant un code de vérification lors de l'inscription.",
    authentication_description:
      "Toutes les actions sélectionnées seront obligatoires pour que les utilisateurs terminent le processus d'inscription.",
    set_a_password_option: 'Créer votre mot de passe',
    verify_at_sign_up_option: "Vérifier lors de l'inscription",
    social_only_creation_description:
      "(Ceci s'applique à la création de compte uniquement via un réseau social)",
    collect_user_profile: 'Collecter le profil utilisateur',
    add_profile_fields: 'Ajouter des champs de profil',
    profile_fields_hint: {
      not_in_list: 'Pas dans la liste ?',
      set_up: 'Configurer',
      go_to: "d'autres champs de profil maintenant.",
    },
  },
  sign_in: {
    title: 'CONNEXION',
    sign_in_identifier_and_auth:
      "Identificateurs et paramètres d'authentification pour la connexion",
    description:
      "Les utilisateurs peuvent se connecter en utilisant n'importe quelle option disponible.",
    add_sign_in_method: 'Ajouter une méthode de connexion',
    add_sign_up_method: "Ajouter une méthode d'inscription",
    password_auth: 'Mot de passe',
    verification_code_auth: 'Code de vérification',
    auth_swap_tip:
      'Echangez les options ci-dessous pour déterminer celle qui apparait en premier dans le processus.',
    require_auth_factor: "Vous devez sélectionner au moins un élément d'authentification.",
    forgot_password: 'Mot de passe oublié',
    forgot_password_description:
      "Les utilisateurs peuvent réinitialiser leur mot de passe en utilisant n'importe quelle méthode de vérification disponible.",
    add_verification_method: 'Ajouter une méthode de vérification',
    email_verification_code: 'Code de vérification e-mail',
    phone_verification_code: 'Code de vérification par téléphone',
  },
  social_sign_in: {
    title: 'CONNEXION VIA RÉSEAU SOCIAL',
    social_sign_in: 'Connexion via réseau social',
    description:
      "Selon l'identificateur obligatoire que vous avez mis en place, votre utilisateur peut être invité à fournir un identificateur lors de l'inscription via un réseau social.",
    add_social_connector: 'Ajouter un connecteur social',
    set_up_hint: {
      not_in_list: 'Pas dans la liste?',
      set_up_more: 'Configurer',
      go_to: "d'autres connecteurs sociaux maintenant.",
    },
    settings_title: 'Expérience de connexion sociale',
    automatic_account_linking: 'Lier automatiquement les comptes avec le même identifiant',
    automatic_account_linking_tip:
      "Lors de l'activation, si un utilisateur se connecte avec une nouvelle identité sociale et qu'il y a exactement un compte existant avec le même identifiant (par exemple, une adresse e-mail), Logto liera automatiquement l'identité sociale à ce compte. L'utilisateur ne sera pas invité à choisir s'il souhaite lier les comptes.",
    required_sign_up_identifiers:
      "Exiger des utilisateurs qu'ils fournissent l'identifiant d'inscription manquant",
    required_sign_up_identifiers_tip:
      "Lors de l'activation, les utilisateurs se connectant via des fournisseurs sociaux doivent remplir tout identifiant d'inscription manquant requis (tel qu'un e-mail) avant de terminer leur connexion.\n\nSi désactivé, les utilisateurs peuvent continuer sans fournir les identifiants manquants, même si le compte social ne les a pas synchronisés.",
  },
  passkey_sign_in: {
    title: "CONNEXION PAR CLÉ D'ACCÈS",
    passkey_sign_in: "Connexion par clé d'accès",
    enable_passkey_sign_in_description:
      "Permettre aux utilisateurs d'accéder rapidement et en toute sécurité à l'application via une clé d'accès (WebAuthn), en utilisant la biométrie ou une clé de sécurité, etc.",
    prompts: "Invites de clé d'accès",
    show_passkey_button:
      'Afficher le bouton "Continuer avec la clé d\'accès" sur la page de connexion',
    show_passkey_button_tip:
      "La désactivation du bouton \"Continuer avec la clé d'accès\" rend le flux de connexion basé sur l'identifiant en premier, affichant les options de mot de passe et de clé d'accès à l'étape suivante.",
    allow_autofill:
      "Autoriser l'invitation et le remplissage automatique des clés d'accès enregistrées dans les champs d'identifiant",
  },
  tip: {
    set_a_password:
      "Un ensemble unique de mot de passe pour votre nom d'utilisateur est essentiel.",
    verify_at_sign_up:
      "Nous ne prenons actuellement en charge que les adresses e-mail vérifiée. Votre base utilisateur peut contenir un grand nombre d'adresses e-mail de mauvaise qualité s'il n'y a pas de validation.",
    password_auth:
      "Ceci est essentiel car vous avez activé l'option de configuration d'un mot de passe au cours du processus d'inscription.",
    verification_code_auth:
      "Ceci est essentiel car vous avez uniquement activé l'option de fourniture d'un code de vérification lors de l'inscription. Vous pouvez décocher la case lorsque la configuration d'un mot de passe est autorisée lors du processus d'inscription.",
    email_mfa_enabled:
      'Le code de vérification e-mail est déjà activé pour MFA, il ne peut donc pas être réutilisé comme méthode de connexion principale pour la sécurité.',
    phone_mfa_enabled:
      'Le code de vérification par téléphone est déjà activé pour MFA, il ne peut donc pas être réutilisé comme méthode de connexion principale pour la sécurité.',
    delete_sign_in_method:
      'Ceci est essentiel car vous avez sélectionné {{identifier}} comme identificateur requis.',
    password_disabled_notification:
      "L'option \"Créer votre mot de passe\" est désactivée pour l'inscription avec un nom d'utilisateur, ce qui peut empêcher les utilisateurs de se connecter. Confirmez pour procéder à l'enregistrement.",
  },
  advanced_options: {
    title: 'OPTIONS AVANCÉES',
    enable_single_sign_on: "Activer l'authentification unique en entreprise (SSO)",
    enable_single_sign_on_description:
      "Permettre aux utilisateurs de se connecter à l'application en utilisant une authentification unique avec leurs identités d'entreprise.",
    single_sign_on_hint: {
      prefix: 'Aller à ',
      link: '"Entreprise SSO"',
      suffix: "section pour configurer d'autres connecteurs d'entreprise.",
    },
    show_last_sign_in_method: 'Afficher la dernière méthode de connexion',
    show_last_sign_in_method_description:
      'Indiquez la dernière méthode de connexion utilisée dans ce navigateur pour chaque application.',
    show_sso_branding_before_email_match:
      'Afficher les noms et logos des connecteurs SSO avant la correspondance du domaine e-mail',
    show_sso_branding_before_email_match_description:
      "Lorsque cette option est activée, les noms et logos des connecteurs SSO sont inclus dans la configuration de connexion publique avant qu'un domaine e-mail ne corresponde. Lorsqu'elle est désactivée, ils ne sont révélés qu'après une correspondance.",
    enable_user_registration: "Activer l'inscription des utilisateurs",
    enable_user_registration_description:
      "Activer ou interdire l'inscription des utilisateurs. Une fois désactivée, les utilisateurs peuvent toujours être ajoutés à la console d'administration mais ne peuvent plus créer de compte via l'interface de connexion.",
    unknown_session_redirect_url: 'URL de redirection de session inconnue',
    unknown_session_redirect_url_tip:
      "Parfois, Logto peut ne pas reconnaître la session d’un utilisateur sur la page de connexion, comme lorsque la session expire ou que l’utilisateur met en signet ou partage le lien de connexion. Par défaut, une erreur 404 de “session inconnue” apparaît. Pour améliorer l'expérience utilisateur, définissez une URL de secours pour rediriger les utilisateurs vers votre application et redémarrer l'authentification.",
  },
  username_policy: {
    title: 'Politique de nom d’utilisateur',
    description:
      'Personnalisez les exigences relatives au nom d’utilisateur, notamment la longueur, les caractères autorisés et la sensibilité à la casse.',
    manage_button: 'Gérer',
    modal_title: 'Politique de nom d’utilisateur',
    modal_description:
      'Personnalisez les exigences de nom d’utilisateur pour vos utilisateurs finaux.',
    length: {
      title: 'Longueur du nom d’utilisateur',
      minimum: 'Minimum',
      maximum: 'Maximum',
      min_greater_than_max:
        'La longueur minimale ne peut pas être supérieure à la longueur maximale.',
    },
    allowed_chars: {
      title: 'Types de caractères autorisés',
      uppercase: 'Lettres majuscules (A-Z)',
      lowercase: 'Lettres minuscules (a-z)',
      numbers: 'Chiffres (0-9)',
      underscore: 'Traits de soulignement (_)',
      no_valid_leading_char:
        'Les chiffres seuls ne sont pas autorisés. Activez au moins l’une des options : majuscules, minuscules ou traits de soulignement.',
      no_char_selected: 'Sélectionnez au moins un type de caractère.',
    },
    case_sensitive: {
      title: 'Noms d’utilisateur sensibles à la casse',
      description:
        'Traiter les lettres majuscules et minuscules comme distinctes. « user123 » et « User123 » sont considérés comme des noms d’utilisateur différents.',
    },
    case_conflicts: {
      title: 'Conflits de noms d’utilisateur existants détectés',
      description:
        'Certains noms d’utilisateur entreraient en conflit si la sensibilité à la casse est désactivée. Résolvez les {{count}} groupes en conflit ci-dessous avant d’enregistrer.',
      sample_title: 'Noms d’utilisateur en conflit',
    },
  },
};

export default Object.freeze(sign_up_and_sign_in);
