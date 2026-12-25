const oidc_configs = {
  sessions_card_title: 'Sessions Logto',
  sessions_card_description:
    "Personnalisez la politique de session stockée par le serveur d'autorisation Logto. Elle enregistre l'état d'authentification global de l'utilisateur afin d'activer le SSO et de permettre une réauthentification silencieuse entre applications.",
  session_max_ttl_in_days: 'Durée de vie maximale de la session (TTL) en jours',
  session_max_ttl_in_days_tip:
    "Une limite de durée de vie absolue à partir de la création de la session. Quelle que soit l'activité, la session se termine à l'expiration de cette durée fixe.",
  cloud_private_key_rotation_notice:
    'Dans Logto Cloud, la rotation des clés privées prend effet après une période de grâce de 4 heures.',
  conformance_card_title: 'Conformité à OIDC',
  conformance_card_description:
    'Choisissez si les jetons ID et les réponses userinfo doivent respecter strictement la norme OIDC.',
  updated_at_in_seconds: 'Renvoyer `updated_at` en secondes',
  updated_at_in_seconds_description:
    'Renvoyer `updated_at` en secondes depuis le début de l’époque Unix, comme l’exige OIDC. Si ce paramètre est désactivé, Logto utilise son ancien format en millisecondes. La modification de ce paramètre affecte également les applications SAML qui associent `updated_at` à un attribut.',
  demo_apps_card_title: 'Applications de démonstration intégrées',
  enable_demo_apps: 'Activer les applications de démonstration',
  demo_apps_description:
    'Permet aux utilisateurs de tester la connexion dans l’aperçu en direct et le flux d’autorisation des appareils. Désactiver cette option désactive les deux pages de démonstration et leurs clients OIDC.',
  demo_apps_disabled_tip: 'Les applications de démonstration sont désactivées pour ce locataire.',
  demo_apps_settings: 'Accéder aux paramètres',
  demo_apps_disabled:
    'L’aperçu en direct est indisponible, car les applications de démonstration sont désactivées pour ce locataire.',
};

export default Object.freeze(oidc_configs);
