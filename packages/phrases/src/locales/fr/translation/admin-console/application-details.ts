import concurrent_device_limit from './concurrent-device-limit.js';

const application_details = {
  page_title: "Détails de l'application",
  back_to_applications: 'Retour aux applications',
  check_guide: 'Consulter le guide',
  settings: 'Paramètres',
  settings_description:
    "Une application est un logiciel ou un service enregistré pouvant accéder aux informations utilisateur ou agir pour un utilisateur. Les applications aident Logto à identifier qui demande quoi et gèrent la connexion ainsi que les autorisations. Remplissez les champs obligatoires pour l'authentification.",
  integration: 'Intégration',
  integration_description:
    'Déployez avec les travailleurs sécurisés de Logto, alimentés par le réseau Edge de Cloudflare pour des performances de premier plan et des démarrages à froid de 0ms dans le monde entier.',
  service_configuration: 'Configuration du service',
  service_configuration_description: 'Complétez les configurations nécessaires dans votre service.',
  session: 'Session',
  endpoints_and_credentials: "Points de terminaison & Informations d'identification",
  endpoints_and_credentials_description:
    "Utilisez les points de terminaison et les informations d'identification suivants pour configurer la connexion OIDC dans votre application.",
  refresh_token_settings: 'Token de rafraîchissement',
  refresh_token_settings_description:
    'Gérez les règles du jeton de rafraîchissement pour cette application.',
  provider_token_access: {
    token_storage: 'Stockage des jetons',
    storage_unavailable: 'Indisponible',
    title: 'Accès aux jetons du fournisseur',
    description:
      'Choisissez les connecteurs sociaux via lesquels cette application peut récupérer les jetons d’accès des utilisateurs. Grâce aux jetons stockés dans Secret Vault, elle peut appeler l’API du fournisseur au nom des utilisateurs, même après leur déconnexion de Logto.',
    setup_guide: 'Configurer l’accès aux jetons du fournisseur',
    empty:
      'Pour commencer, ajoutez un connecteur social qui prend en charge le stockage des jetons.',
    confirm_grant:
      'Autoriser {{app}} à récupérer les jetons d’accès stockés pour tout utilisateur lié via le connecteur {{connector}} ?',
    confirm_revoke:
      'Empêcher {{app}} de récupérer des jetons d’accès via le connecteur {{connector}} ? Les jetons déjà récupérés peuvent rester valides jusqu’à leur expiration ou leur révocation par le fournisseur.',
  },
  machine_logs: 'Journaux de machine',
  application_name: "Nom de l'application",
  application_name_placeholder: 'Mon App',
  description: 'Description',
  description_placeholder: 'Entrez la description de votre application',
  config_endpoint: 'Point de configuration du fournisseur OpenID',
  issuer_endpoint: 'Point de terminaison de l’émetteur',
  jwks_uri: 'URI JWKS',
  authorization_endpoint: "Point de terminaison d'autorisation",
  authorization_endpoint_tip:
    "Le point de terminaison pour effectuer l'authentification et l'autorisation. Il est utilisé pour <a>l'authentification</a> OpenID Connect.",
  show_endpoint_details: 'Afficher les détails du point de terminaison',
  hide_endpoint_details: 'Masquer les détails du point de terminaison',
  logto_endpoint: 'Point de terminaison Logto',
  application_id: "ID de l'application",
  application_id_tip:
    "L'identifiant d'application unique généralement généré par Logto. Il signifie également <a>client_id</a> dans OpenID Connect.",
  application_secret: "Secret de l'application",
  application_secret_other: 'Secrets de l’appli',
  redirect_uri: 'URI de redirection',
  redirect_uris: 'URIs de redirection',
  redirect_uri_placeholder: 'https://votre.site.com/app',
  redirect_uri_placeholder_native: 'io.logto://callback',
  redirect_uri_tip:
    "L'URI de redirection après la connexion d'un utilisateur (qu'elle soit réussie ou non). Voir OpenID Connect <a>AuthRequest</a> pour plus d'informations.",
  mixed_redirect_uri_warning:
    "Le type de votre application n'est pas compatible avec au moins une des URIs de redirection. Cela ne suit pas les meilleures pratiques et nous recommandons fortement de garder les URIs de redirection cohérentes.",
  wildcard_redirect_uri_warning:
    "Les URIs de redirection avec wildcard ne sont pas standard OIDC et peuvent augmenter la surface d'attaque. Utilisez-les avec prudence et privilégiez des URIs exactes lorsque c'est possible.",
  post_sign_out_redirect_uri: 'URI de redirection post-déconnexion',
  post_sign_out_redirect_uris: 'URI de redirection après la déconnexion',
  post_sign_out_redirect_uri_placeholder: 'https://votre.site.com/home',
  post_sign_out_redirect_uri_tip:
    "L'URI de redirection après la déconnexion de l'utilisateur (facultatif). Cela peut n'avoir aucun effet pratique dans certains types d'applications.",
  cors_allowed_origins: 'Origines CORS autorisées',
  cors_allowed_origins_placeholder: 'https://votre.site.com',
  cors_allowed_origins_tip:
    "Par défaut, toutes les origines des URI de redirection seront autorisées. En général, aucune action n'est requise pour ce champ. Consultez la documentation <a>MDN</a> pour des informations détaillées.",
  token_endpoint: 'Point de terminaison du jeton',
  user_info_endpoint: "Point de terminaison de l'utilisateur",
  enable_admin_access: "Activer l'accès administrateur",
  enable_admin_access_label:
    "Activer ou désactiver l'accès à l'API de gestion. Une fois activé, vous pouvez utiliser des jetons d'accès pour appeler l'API de gestion au nom de cette application.",
  always_issue_refresh_token: 'Toujours émettre le Refresh Token.',
  always_issue_refresh_token_label:
    "En activant cette configuration, Logto pourra toujours émettre des Refresh Tokens, indépendamment de la présentation ou non de la demande d'authentification `prompt=consent`. Cependant, cette pratique est découragée sauf si nécessaire, car elle n'est pas compatible avec OpenID Connect et peut potentiellement causer des problèmes.",
  refresh_token_ttl: 'Durée de vie du Refresh Token en jours',
  refresh_token_ttl_tip:
    "La durée pendant laquelle un Refresh Token peut être utilisé pour demander de nouveaux jetons d'accès avant qu'il n'expire et devienne invalide. Les demandes de jeton étendront la durée de vie du Refresh Token à cette valeur.",
  grant_ttl: "Durée de vie (TTL) de l'autorisation en jours",
  grant_ttl_tip:
    "La durée maximale pendant laquelle une autorisation utilisateur reste valide pour cette application, même lorsque la rotation du Refresh Token est activée. S'applique uniquement aux nouvelles autorisations : la raccourcir ne raccourcit ni ne révoque les autorisations existantes. La durée de vie effective d'un Refresh Token est limitée par le premier événement atteint : TTL de l'autorisation, TTL du Refresh Token, liaison à la session ou révocation explicite. Le TTL de l'autorisation n'impose pas de réauthentification interactive périodique tant qu'une session OIDC active existe dans le navigateur.",
  grant_ttl_greater_than_refresh_token_ttl_spa:
    'Pour les applications monopages (SPA), la rotation du Refresh Token ne prolonge pas son expiration ; les Refresh Tokens expirent donc toujours après leur TTL.',
  grant_ttl_greater_than_refresh_token_ttl_no_rotation:
    'Lorsque la rotation du Refresh Token est désactivée, les Refresh Tokens ne sont pas renouvelés et expirent toujours après leur TTL.',
  grant_ttl_less_than_refresh_token_ttl:
    "Les Refresh Tokens ne peuvent plus être utilisés après l'expiration de l'autorisation ; leur durée de vie effective est donc plafonnée par le TTL de l'autorisation.",
  rotate_refresh_token: 'Tourner le Refresh Token',
  rotate_refresh_token_label:
    "Lorsqu'elle est activée, Logto émettra un nouveau Refresh Token pour les demandes de jeton lorsque 70% de la durée de vie (TTL) d'origine est écoulée ou que certaines conditions sont remplies. <a>En savoir plus</a>",
  rotate_refresh_token_label_for_public_clients:
    "Lorsqu'elle est activée, Logto émettra un nouveau token de rafraîchissement pour chaque demande de token. <a>En savoir plus</a>",
  backchannel_logout: 'Déconnexion en backchannel',
  backchannel_logout_description:
    'Configurez le point de terminaison de déconnexion en backchannel OpenID Connect et si une session est requise pour cette application.',
  backchannel_logout_uri: 'URI de déconnexion en backchannel',
  backchannel_logout_uri_session_required: 'La session est-elle requise ?',
  backchannel_logout_uri_session_required_description:
    "Lorsqu'elle est activée, le RP exige qu'une réclamation `sid` (ID de session) soit incluse dans le jeton de déconnexion pour identifier la session RP avec l'OP lorsque l'`URI de déconnexion en backchannel` est utilisé.",
  token_exchange: 'Échange de jetons',
  token_exchange_description: 'Gérez les paramètres d’échange de jetons pour cette application.',
  allow_token_exchange: 'Autoriser l’échange de jetons',
  allow_token_exchange_description:
    'Autorisez cette application à initier des requêtes d’échange de jetons. Ceci est nécessaire pour <impersonationLink>l’usurpation d’utilisateur</impersonationLink> et les <patLink>jetons d’accès personnels</patLink>.',
  allow_token_exchange_public_client_warning:
    'Activer l’échange de jetons pour les clients publics (application monopage / application native) n’est pas recommandé. Les clients publics ne peuvent pas stocker les identifiants de manière sécurisée, ce qui peut exposer votre application à des risques d’usurpation de jeton.',
  device_flow_tag: "Flux d'appareil",
  device_flow_notification:
    "Cette application active le flux d'autorisation d'appareil OAuth 2.0 (Device Authorization Flow) pour les appareils à saisie limitée ou les applications sans interface (par ex., téléviseurs, CLI). Les utilisateurs complètent la connexion sur un appareil séparé en saisissant un code d'appareil ou en scannant un QR code. <a>En savoir plus</a>",
  device_flow_try_demo: 'Essayer la démo',
  delete_description:
    "Cette action ne peut être annulée. Elle supprimera définitivement l'application. Veuillez entrer le nom de l'application <span>{{nom}}</span> pour confirmer.",
  enter_your_application_name: 'Entrez le nom de votre application',
  application_deleted: "L'application {{name}} a été supprimée avec succès.",
  redirect_uri_required: 'Vous devez entrer au moins un URI de redirection.',
  app_domain_description_1:
    "N'hésitez pas à utiliser votre domaine avec {{domain}} alimenté par Logto, qui est valide en permanence.",
  app_domain_description_2:
    "N'hésitez pas à utiliser votre domaine <domain>{{domain}}</domain> qui est valide en permanence.",
  custom_rules: "Règles d'authentification personnalisées",
  custom_rules_placeholder: '^/(admin|privacy)/.+$',
  custom_rules_description:
    'Définissez des règles avec des expressions régulières pour les routes nécessitant une authentification. Par défaut : protection totale du site si laissé vide.',
  authentication_routes: "Routes d'authentification",
  custom_rules_tip:
    "Voici deux scénarios possibles :<ol><li>Pour protéger uniquement les routes '/admin' et '/privacy' avec une authentification : ^/(admin|privacy)/.*</li><li>Pour exclure les images JPG de l'authentification : ^(?!.*\\.jpg$).*$</li></ol>",
  authentication_routes_description:
    "Redirigez votre bouton d'authentification en utilisant les routes spécifiées. Remarque : Ces routes sont inchangeables.",
  protect_origin_server: "Protéger votre serveur d'origine",
  protect_origin_server_description:
    "Assurez-vous de protéger votre serveur d'origine contre un accès direct. Référez-vous au guide pour plus de <a>instructions détaillées</a>.",
  third_party_settings_description:
    "Intégrez des applications tierces avec Logto comme votre fournisseur d'identité (IdP) en utilisant OIDC / OAuth 2.0, avec un écran de consentement pour l'autorisation de l'utilisateur.",
  session_duration: 'Durée de la session (jours)',
  try_it: 'Essayez',
  no_organization_placeholder: 'Aucune organisation trouvée. <a>Aller aux organisations</a>',
  field_custom_data: 'Données personnalisées',
  field_custom_data_tip:
    'Informations supplémentaires personnalisées de l’application non listées dans les propriétés prédéfinies de l’application, telles que les paramètres et configurations spécifiques à l’entreprise.',
  custom_data_invalid: 'Les données personnalisées doivent être un objet JSON valide.',
  access_control: {
    name: 'Règles',
    title: 'Contrôle d’accès',
    description: 'Personnalisez vos règles pour le contrôle d’accès au niveau de l’application.',
    enable: 'Activer le contrôle d’accès au niveau de l’application',
    enable_description:
      'Activez un contrôle d’accès granulaire pour limiter les utilisateurs pouvant accéder à cette application. S’il est désactivé, tous les utilisateurs inscrits dans le système peuvent y accéder.',
    enable_without_rules_notice:
      'Ajoutez au moins une règle d’accès avant d’activer le contrôle d’accès.',
    load_error: 'Échec du chargement des règles de contrôle d’accès.',
    custom_allow_rules: 'Règles d’autorisation personnalisées',
    custom_allow_rules_description:
      'Créez des règles pour que les utilisateurs avec certains attributs puissent accéder automatiquement. Au moins une règle est requise lorsque cette option est activée.',
    rules: 'Règles d’accès',
    add_rules: 'Ajouter des règles',
    rules_description:
      'Les utilisateurs peuvent accéder à cette application lorsqu’ils correspondent à l’une des règles configurées.',
    empty_rules_description: 'Aucune règle n’est encore configurée.',
    delete_rule_confirmation: 'Voulez-vous vraiment supprimer cette règle ?',
    rule_table_rules: 'Règles',
    rule_table_description: 'Description',
    rule_table_users: 'Utilisateurs',
    rule_table_members: 'Membres',
    rule_table_user_id: 'ID utilisateur',
    rule_count: '{{count}} règle',
    rule_count_other: '{{count}} règles',
    rule_users: 'Utilisateurs',
    rule_users_description: 'Des utilisateurs spécifiques peuvent accéder à cette application.',
    rule_roles: 'Rôles',
    rule_user_roles: 'Rôles utilisateur',
    rule_user_roles_description:
      'Les utilisateurs associés aux rôles utilisateur sélectionnés peuvent accéder à cette application.',
    rule_organizations: 'Organisations',
    rule_organizations_description:
      'Tous les membres actuels et futurs des organisations sélectionnées peuvent accéder à cette application.',
    rule_organization_roles: 'Rôles d’organisation',
    rule_organization_roles_description:
      'Les membres disposant des rôles d’organisation sélectionnés dans les organisations sélectionnées peuvent accéder à cette application.',
  },
  branding: {
    name: 'Marque',
    description:
      'Personnalisez le logo de l’application et la couleur de la marque pour l’expérience de connexion au niveau de l’application.',
    description_third_party:
      "Personnalisez le nom d'affichage et le logo de votre application sur l'écran de consentement.",
    app_logo: 'Logo de l’application',
    app_level_sie: 'Expérience de connexion au niveau de l’application',
    app_level_sie_switch:
      'Activez l’expérience de connexion au niveau de l’application et configurez le branding spécifique à l’application. Si désactivée, l’expérience de connexion omni sera utilisée.',
    app_level_sie_switch_with_terms:
      'Activez l’expérience de connexion au niveau de l’application pour personnaliser le branding et les conditions de cette application. Si désactivée, l’expérience de connexion omni sera utilisée.',
    app_level_sie_no_overrides:
      'Personnalisez au moins un paramètre ci-dessous pour enregistrer. Pour utiliser l’expérience de connexion omni, désactivez cet interrupteur.',
    more_info: "Plus d'informations",
    more_info_description:
      "Offrez aux utilisateurs plus de détails sur votre application sur l'écran de consentement.",
    display_name: "Nom d'affichage",
    application_logo: 'Logo de l’application',
    application_logo_dark: 'Logo de l’application (sombre)',
    brand_color: 'Couleur de la marque',
    brand_color_dark: 'Couleur de la marque (sombre)',
    terms_of_use_url: "URL des conditions d'utilisation de l'application",
    privacy_policy_url: "URL de la politique de confidentialité de l'application",
    terms_and_privacy: 'Conditions et confidentialité',
    terms_and_privacy_description:
      'Personnalisez les liens des conditions d’utilisation et de la politique de confidentialité pour cette application. S’ils sont laissés vides, les paramètres de l’expérience de connexion omni seront utilisés.',
    use_omni_agree_to_terms_policy: 'Utiliser le paramètre de l’expérience de connexion omni',
    agree_to_terms_policy_description:
      'Cette politique s’applique uniquement lorsque la page de connexion ou d’inscription de cette application est affichée. Les utilisateurs disposant d’une session existante peuvent être connectés sans qu’il leur soit demandé d’accepter à nouveau.',
  },
  permissions: {
    name: 'Permissions',
    description:
      "Sélectionnez les permissions requises par l'application tierce pour l'autorisation de l'utilisateur afin d'accéder à des types de données spécifiques.",
    user_permissions: "Données personnelles de l'utilisateur",
    organization_permissions: "Accès à l'organisation",
    table_name: 'Accorder des permissions',
    field_name: 'Permission',
    field_description: "Affiché à l'écran de consentement",
    delete_text: 'Supprimer la permission',
    permission_delete_confirm:
      'Cette action retirera les autorisations accordées à l’application tierce, l’empêchant de demander l’autorisation de l’utilisateur pour des types de données spécifiques. Êtes-vous sûr de vouloir continuer ?',
    permissions_assignment_description:
      "Sélectionnez les permissions demandées par l'application tierce pour l'autorisation de l'utilisateur afin d'accéder à des types de données spécifiques.",
    user_profile: 'Données utilisateur',
    api_permissions: "Permissions d'API",
    organization: "Permissions d'organisation",
    user_permissions_assignment_form_title: 'Ajouter les permissions du profil utilisateur',
    organization_permissions_assignment_form_title: "Ajouter les permissions de l'organisation",
    api_resource_permissions_assignment_form_title: "Ajouter les permissions des ressources d'API",
    user_data_permission_description_tips:
      'Vous pouvez modifier la description des permissions relatives aux données personnelles des utilisateurs via "Expérience de connexion > Contenu > Gérer la langue"',
    permission_description_tips:
      "Lorsque Logto est utilisé comme fournisseur d'identités (IdP) pour l'authentification dans des applications tierces, et que les utilisateurs doivent donner leur autorisation, cette description apparaît sur l'écran de consentement.",
    user_title: 'Utilisateur',
    user_description:
      "Sélectionnez les permissions demandées par l'application tierce pour accéder à des données utilisateur spécifiques.",
    grant_user_level_permissions: 'Accorder des permissions des données utilisateur',
    organization_title: 'Organisation',
    organization_description:
      "Sélectionnez les permissions demandées par l'application tierce pour accéder à des données d'organisation spécifiques.",
    grant_organization_level_permissions: "Accorder des permissions des données d'organisation",
    oidc_title: 'OIDC',
    oidc_description:
      'Les permissions OIDC de base sont configurées automatiquement pour votre application. Ces scopes sont essentiels à l’authentification et ne sont pas affichés sur l’écran de consentement de l’utilisateur.',
    default_oidc_permissions: 'Permissions OIDC par défaut',
    permission_column: 'Permission',
    guide_column: 'Guide',
    openid_permission: 'openid',
    openid_permission_guide:
      "Optionnel pour l’accès aux ressources OAuth.\nRequis pour l’authentification OIDC. Donne accès à un jeton d’identification (ID token) et permet d’accéder à 'userinfo_endpoint'.",
    offline_access_permission: 'offline_access',
    offline_access_permission_guide:
      'Optionnel. Récupère des jetons d’actualisation (refresh tokens) pour un accès de longue durée ou des tâches en arrière-plan.',
  },
  roles: {
    assign_button: 'Attribuer des rôles de machine à machine',
    delete_description:
      'Cette action supprimera ce rôle de cette application machine-to-machine. Le rôle lui-même existera toujours, mais il ne sera plus associé à cette application machine-to-machine.',
    deleted: '{{name}} a été supprimé(e) avec succès de cette application machine-to-machine.',
    assign_title: 'Attribuer des rôles de machine à machine à {{name}}',
    assign_subtitle:
      "Les applications machine à machine doivent disposer de rôles machine à machine pour accéder aux ressources API associées. Lorsque plusieurs rôles sont attribués, l'application reçoit les autorisations combinées de l'ensemble de ces rôles.",
    assign_role_field: 'Attribuer des rôles de machine à machine',
    role_search_placeholder: 'Rechercher par nom de rôle',
    added_text: '{{value, number}} ajouté(s)',
    assigned_app_count: '{{value, number}} applications',
    confirm_assign: 'Attribuer des rôles de machine à machine',
    role_assigned: 'Rôle(s) attribué(e)s avec succès',
    search: 'Rechercher par nom de rôle, description ou ID',
    empty: 'Aucun rôle disponible',
  },
  secrets: {
    value: 'Valeur',
    empty: "L'application n'a aucun secret.",
    created_at: 'Créé à',
    expires_at: 'Expire à',
    never: 'Jamais',
    create_new_secret: 'Créer un nouveau secret',
    delete_confirmation:
      'Cette action ne peut pas être annulée. Êtes-vous sûr de vouloir supprimer ce secret ?',
    deleted: 'Le secret a été supprimé avec succès.',
    activated: 'Le secret a été activé avec succès.',
    deactivated: 'Le secret a été désactivé avec succès.',
    legacy_secret: 'Secret hérité',
    expired: 'Expiré',
    expired_tooltip: 'Ce secret a expiré le {{date}}.',
    create_modal: {
      title: "Créer un secret d'application",
      expiration: 'Expiration',
      expiration_description: 'Le secret expirera le {{date}}.',
      expiration_description_never:
        "Le secret n'expirera jamais. Nous recommandons de définir une date d'expiration pour une sécurité renforcée.",
      days: '{{count}} jour',
      days_other: '{{count}} jours',
      years: '{{count}} an',
      years_other: '{{count}} ans',
      created: 'Le secret {{name}} a été créé avec succès.',
    },
    edit_modal: {
      title: "Modifier le secret de l'application",
      edited: 'Le secret {{name}} a été modifié avec succès.',
    },
  },
  saml_idp_config: {
    title: 'Métadonnées SAML IdP',
    description:
      'Utilisez les métadonnées suivantes et le certificat pour configurer le SAML IdP dans votre application.',
    metadata_url_label: 'URL des métadonnées IdP',
    single_sign_on_service_url_label: 'URL du service de connexion unique',
    idp_entity_id_label: "ID d'entité IdP",
  },
  saml_idp_certificates: {
    title: 'Certificat de signature SAML',
    expires_at: 'Expire à',
    finger_print: 'Empreinte digitale',
    status: 'Statut',
    active: 'Actif',
    inactive: 'Inactif',
  },
  saml_idp_name_id_format: {
    title: "Format de l'ID de nom",
    description: "Sélectionnez le format d'ID de nom du SAML IdP.",
    persistent: 'Persistant',
    persistent_description: "Utilisez l'ID utilisateur Logto comme ID de nom",
    transient: 'Transitoire',
    transient_description: 'Utilisez un ID utilisateur unique comme ID de nom',
    unspecified: 'Non spécifié',
    unspecified_description: "Utilisez l'ID utilisateur Logto comme ID de nom",
    email_address: 'Adresse e-mail',
    email_address_description: "Utilisez l'adresse e-mail comme ID de nom",
  },
  saml_idp_authentication: {
    always_force_authn: 'Toujours forcer l’authentification',
    always_force_authn_description:
      'Exige que les utilisateurs se reconnectent chaque fois qu’ils accèdent à cette application, même s’ils ont déjà une session Logto.',
    always_force_authn_tip:
      'Lorsque cette option est activée, Logto demande toujours aux utilisateurs de se reconnecter pour cette application. Lorsqu’elle est désactivée, une session Logto existante est réutilisée à moins que le fournisseur de services ne demande une nouvelle authentification avec ForceAuthn.',
  },
  saml_encryption_config: {
    encrypt_assertion: "Crypter l'assertion SAML",
    encrypt_assertion_description: "En activant cette option, l'assertion SAML sera cryptée.",
    encrypt_then_sign: 'Crypter puis signer',
    encrypt_then_sign_description:
      "En activant cette option, l'assertion SAML sera cryptée puis signée ; sinon, l'assertion SAML sera signée puis cryptée.",
    certificate: 'Certificat',
    certificate_tooltip:
      "Copiez et collez le certificat x509 que vous obtenez de votre fournisseur de services pour chiffrer l'assertion SAML.",
    certificate_placeholder:
      '-----BEGIN CERTIFICATE-----\nMIICYDCCAcmgAwIBA...\n-----END CERTIFICATE-----\n',
    certificate_missing_error: 'Le certificat est requis.',
    certificate_invalid_format_error:
      'Format de certificat invalide détecté. Veuillez vérifier le format du certificat et réessayer.',
  },
  saml_app_attribute_mapping: {
    name: 'Mappages des attributs',
    title: 'Mappages des attributs de base',
    description:
      "Ajoutez des mappages d'attributs pour synchroniser le profil utilisateur de Logto vers votre application.",
    col_logto_claims: 'Valeur de Logto',
    col_sp_claims: 'Nom de la valeur de votre application',
    add_button: 'Ajouter un autre',
    static_attributes_title: 'Attributs statiques',
    static_attributes_description:
      'Ajoutez des attributs fixes envoyés dans chaque assertion SAML, comme des valeurs constantes requises par votre application.',
  },
  concurrent_device_limit,
};

export default Object.freeze(application_details);
