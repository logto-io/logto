const users = {
  page_title: 'Gestion des utilisateurs',
  title: 'Gestion des utilisateurs',
  subtitle:
    "Gérer les identités des utilisateurs, y compris la création d'utilisateurs, la modification des informations sur les utilisateurs, la consultation des journaux des utilisateurs, la réinitialisation des mots de passe et la suppression des utilisateurs.",
  create: 'Ajouter un utilisateur',
  create_subtitle: "Fournir au moins l'un des champs suivants pour continuer.",
  error_missing_identifier: 'Vous devez saisir au moins un identifiant pour créer un utilisateur.',
  user_name: 'Utilisateur',
  application_name: "De l'application",
  latest_sign_in: 'Dernière connexion',
  create_form_username: "Nom d'utilisateur",
  create_form_password: 'Mot de passe',
  create_form_name: 'Nom complet',
  placeholder_name: 'Monsieur/Madame Dupont',
  placeholder_email: 'mdupont@example.com',
  placeholder_username: 'user123',
  placeholder_phone: '+33 1 23 45 67 89',
  unnamed: 'Sans nom',
  search: "Rechercher par nom, email, téléphone ou nom d'utilisateur",
  check_user_detail: "Vérifier les détails de l'utilisateur",
  placeholder_title: 'Gestion des utilisateurs',
  placeholder_description:
    "Chaque utilisateur a un profil contenant toutes les informations sur l'utilisateur. Il est composé de données de base, d'identités sociales et de données personnalisées.",
  dev_tenant_data_retention_notice:
    'Dans les tenants de développement, les comptes utilisateurs de plus de 90 jours sont automatiquement supprimés. <a>En savoir plus</a>',
  retention: {
    unlinked_notice:
      'Dans les tenants de développement, les comptes utilisateurs de plus de 90 jours sont automatiquement supprimés. Associez ce tenant à un tenant Pro ou Enterprise, puis choisissez les utilisateurs de test à conserver. <a>En savoir plus</a>',
    linked_notice:
      'Logto Cloud supprime les comptes de plus de 90 jours de ce tenant de développement, sauf ceux marqués comme à conserver. <a>En savoir plus</a>',
    retained: 'Conservé',
    counter: '{{total}} sur {{limit}} conservés',
    retain: 'Conserver l’utilisateur',
    stop: 'Arrêter la conservation',
    stop_title: 'Arrêter de conserver le compte de {{name}} ?',
    stop_warning:
      'Logto Cloud supprimera ce compte lors du prochain nettoyage planifié s’il a alors plus de 90 jours.',
    limit_reached:
      'Les {{limit}} places sont prises. Arrêtez d’abord de conserver un autre compte.',
    saved: 'Le compte est conservé.',
    stopped: 'Le compte n’est plus conservé.',
    unlinked: 'Ce locataire n’est plus associé à un locataire de production.',
  },
};

export default Object.freeze(users);
