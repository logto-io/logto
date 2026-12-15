import concurrent_device_limit from './concurrent-device-limit.js';

const application_details = {
  page_title: 'Детали приложения',
  back_to_applications: 'Вернуться к приложениям',
  check_guide: 'Проверить гид',
  settings: 'Настройки',
  settings_description:
    '«Приложение» — это зарегистрированное программное обеспечение или сервис, которое может получать доступ к информации пользователя либо действовать от его имени. Приложения помогают узнавать, кто запрашивает какие данные у Logto и обрабатывать вход и разрешения. Заполните необходимые поля для аутентификации.',
  integration: 'Интеграция',
  integration_description:
    'Развертывайте защищенные рабочие процессы Logto, работающие на сети реберного узла Cloudflare, для обеспечения высочайшей производительности и нулевого времени запуска в любой точке мира.',
  service_configuration: 'Конфигурация службы',
  service_configuration_description: 'Завершите необходимые настройки в своем сервисе.',
  session: 'Сессия',
  endpoints_and_credentials: 'Конечные точки и учетные данные',
  endpoints_and_credentials_description:
    'Используйте следующие конечные точки и учетные данные для настройки соединения OIDC в своем приложении.',
  refresh_token_settings: 'Обновить токен',
  refresh_token_settings_description:
    'Управляйте правилами обновления токенов для этого приложения.',
  machine_logs: 'Машинные журналы',
  application_name: 'Название приложения',
  application_name_placeholder: 'Мое приложение',
  description: 'Описание',
  description_placeholder: 'Введите описание своего приложения',
  config_endpoint: 'Конечная точка конфигурации OpenID Provider',
  issuer_endpoint: 'Конечная точка издателя',
  jwks_uri: 'URI JWKS',
  authorization_endpoint: 'Конечная точка авторизации',
  authorization_endpoint_tip:
    'Конечная точка для аутентификации и авторизации. Он используется для аутентификации <a>OpenID Connect</a>.',
  show_endpoint_details: 'Показать подробности конечной точки',
  hide_endpoint_details: 'Скрыть подробности конечной точки',
  logto_endpoint: 'Конечная точка Logto',
  application_id: 'ID приложения',
  application_id_tip:
    'Уникальный идентификатор приложения, обычно генерируемый Logto. Он также означает «<a>client_id</a>» в OpenID Connect.',
  application_secret: 'Секрет приложения',
  application_secret_other: 'Секреты приложения',
  redirect_uri: 'URI перенаправления',
  redirect_uris: 'URI перенаправления',
  redirect_uri_placeholder: 'https://ваш.вебсайт.com/приложение',
  redirect_uri_placeholder_native: 'io.logto://callback',
  redirect_uri_tip:
    'URI перенаправляется после входа пользователя (успешного или нет). См. OpenID Connect <a>AuthRequest</a> для получения дополнительной информации.',
  mixed_redirect_uri_warning:
    'Тип вашего приложения несовместим как минимум с одним из URI перенаправления. Это не соответствует лучшим практикам, и мы настоятельно рекомендуем держать URI перенаправления согласованными.',
  wildcard_redirect_uri_warning:
    'URI перенаправления с подстановочными знаками не являются стандартом OIDC и могут увеличить поверхность атаки. Используйте с осторожностью и по возможности предпочитайте точные URI перенаправления.',
  post_sign_out_redirect_uri: 'URI перенаправления после выхода из системы',
  post_sign_out_redirect_uris: 'URI перенаправления после выхода из системы',
  post_sign_out_redirect_uri_placeholder: 'https://ваш.вебсайт.com/домашняя страница',
  post_sign_out_redirect_uri_tip:
    'URI перенаправляется после выхода пользователя (необязательно). Это может не иметь практического эффекта в некоторых типах приложений.',
  cors_allowed_origins: 'Разрешенные источники CORS',
  cors_allowed_origins_placeholder: 'https://ваш.вебсайт.com',
  cors_allowed_origins_tip:
    'По умолчанию разрешены все источники URI перенаправления. Обычно для этого поля не требуется никаких действий. См. <a>Документацию MDN</a> для получения подробной информации.',
  token_endpoint: 'Конечная точка токена',
  user_info_endpoint: 'Конечная точка информации о пользователе',
  enable_admin_access: 'Включить доступ администратора',
  enable_admin_access_label:
    'Включить или отключить доступ к API управления. После включения вы можете использовать токены доступа для вызова API управления от имени этого приложения.',
  always_issue_refresh_token: 'Всегда выдавать Refresh Token',
  always_issue_refresh_token_label:
    'Включение этой настройки позволит Logto всегда выдавать Refresh Tokens, независимо от того, была ли в запросе на аутентификацию предложена команда `prompt=consent`. Однако данная практика не рекомендуется, если это необходимо, поскольку она несовместима с OpenID Connect и может вызвать проблемы.',
  refresh_token_ttl: 'Time to Live (TTL) Refresh Token в днях',
  refresh_token_ttl_tip:
    'Продолжительность, на протяжении которой Refresh Token может использоваться для запроса новых токенов доступа, прежде чем он истечет и станет недействительным. Запросы токенов будут продлевать TTL Refresh Token до этого значения.',
  rotate_refresh_token: 'Поворот Refresh Token',
  rotate_refresh_token_label:
    'При включении Logto будет выдавать новый Refresh Token для запросов токенов, когда пройдет 70% изначального Time to Live (TTL) или будут выполнены определенные условия. <a>Узнать больше</a>',
  rotate_refresh_token_label_for_public_clients:
    'При включении Logto будет выдавать новый Refresh Token для каждого запроса токена. <a>Узнать больше</a>',
  backchannel_logout: 'Отключение обратного канала',
  backchannel_logout_description:
    'Настройте конечную точку отключения обратного канала OpenID Connect и требуется ли сеанс для этого приложения.',
  backchannel_logout_uri: 'URI для отключения обратного канала',
  backchannel_logout_uri_session_required: 'Требуется ли сеанс?',
  backchannel_logout_uri_session_required_description:
    'При включении RP требует, чтобы претензия `sid` (идентификатор сеанса) была включена в токен выхода, чтобы идентифицировать сеанс RP с OP, когда используется `backchannel_logout_uri`.',
  token_exchange: 'Обмен токенов',
  token_exchange_description: 'Управляйте настройками обмена токенов для этого приложения.',
  allow_token_exchange: 'Разрешить обмен токенов',
  allow_token_exchange_description:
    'Разрешите этому приложению инициировать запросы на обмен токенов. Это необходимо для <impersonationLink>подмены пользователя</impersonationLink> и <patLink>персональных токенов доступа</patLink>.',
  allow_token_exchange_public_client_warning:
    'Включать обмен токенов для публичных клиентов (SPA / нативное приложение) не рекомендуется. Публичные клиенты не могут безопасно хранить учетные данные, что может подвергнуть ваше приложение рискам подмены токенов.',
  device_flow_tag: 'Поток устройства',
  device_flow_notification:
    'Это приложение использует OAuth 2.0 Device Authorization Flow для устройств с ограниченным вводом или безголовых приложений (например, телевизоров, CLI). Пользователи завершают вход на отдельном устройстве, вводя код устройства или сканируя QR-код. <a>Узнать больше</a>',
  device_flow_try_demo: 'Попробовать демо',
  delete_description:
    'Это действие нельзя отменить. Оно навсегда удалит приложение. Введите название приложения <span> {{name}} </span>, чтобы подтвердить.',
  enter_your_application_name: 'Введите название своего приложения',
  application_deleted: 'Приложение {{name}} успешно удалено',
  redirect_uri_required: 'Вы должны ввести по крайней мере один URI перенаправления',
  app_domain_description_1:
    'Не стесняйтесь использовать ваш домен с {{domain}}, под управлением Logto, который имеет постоянную действительность.',
  app_domain_description_2:
    'Смело используйте ваш домен <domain>{{domain}}</domain>, который имеет постоянную действительность.',
  custom_rules: 'Пользовательские правила аутентификации',
  custom_rules_placeholder: '^/(admin|privacy)/.+$',
  custom_rules_description:
    'Установите правила с использованием регулярных выражений для требуемых маршрутов, требующих аутентификации. По умолчанию: защита всего сайта, если оставить пустым.',
  authentication_routes: 'Маршруты аутентификации',
  custom_rules_tip:
    "Вот два варианта сценариев:<ol><li>Для защиты только маршрутов '/admin' и '/privacy' аутентификацией: ^/(admin|privacy)/.*</li><li>Для исключения из аутентификации изображений JPG: ^(?!.*\\.jpg$).*$</li></ol>",
  authentication_routes_description:
    'Перенаправьте вашу кнопку аутентификации, используя указанные маршруты. Примечание: Эти маршруты незаменяемы.',
  protect_origin_server: 'Защита вашего исходного сервера',
  protect_origin_server_description:
    'Обеспечьте защиту вашего исходного сервера от прямого доступа. Обратитесь к руководству для получения более <a>подробных инструкций</a>.',
  third_party_settings_description:
    'Интегрируйте сторонние приложения с Logto в качестве вашего провайдера идентификации (IdP), используя OIDC / OAuth 2.0, с экраном согласия для авторизации пользователя.',
  session_duration: 'Продолжительность сеанса (дни)',
  try_it: 'Попробуйте',
  no_organization_placeholder: 'Организация не найдена. <a>Перейти к организациям</a>',
  field_custom_data: 'Пользовательские данные',
  field_custom_data_tip:
    'Дополнительная информация о приложении, не указанная в предопределенных свойствах приложения, такая как настройки и конфигурации, специфичные для бизнеса.',
  custom_data_invalid: 'Пользовательские данные должны быть допустимым объектом JSON',
  access_control: {
    name: 'Правила',
    title: 'Контроль доступа',
    description: 'Настройте правила контроля доступа на уровне приложения.',
    enable: 'Включить контроль доступа на уровне приложения',
    enable_description:
      'Включите детальный контроль доступа, чтобы ограничить пользователей, которые могут получить доступ к этому приложению. Если он отключен, все зарегистрированные пользователи в системе могут получить доступ к нему.',
    enable_without_rules_notice:
      'Добавьте хотя бы одно правило доступа перед включением контроля доступа.',
    load_error: 'Не удалось загрузить правила контроля доступа.',
    custom_allow_rules: 'Пользовательские разрешающие правила',
    custom_allow_rules_description:
      'Создайте правила, чтобы пользователи с определенными атрибутами могли получать доступ автоматически. При включении требуется хотя бы одно правило.',
    rules: 'Правила доступа',
    add_rules: 'Добавить правила',
    rules_description:
      'Пользователи могут получить доступ к приложению, если соответствуют любому из настроенных правил.',
    empty_rules_description: 'Правила еще не настроены.',
    delete_rule_confirmation: 'Вы уверены, что хотите удалить это правило?',
    rule_table_rules: 'Правила',
    rule_table_description: 'Описание',
    rule_table_users: 'Пользователи',
    rule_table_members: 'Участники',
    rule_table_user_id: 'ID пользователя',
    rule_count: '{{count}} правило',
    rule_count_other: '{{count}} правил',
    rule_users: 'Пользователи',
    rule_users_description: 'Указанные пользователи могут получить доступ к этому приложению.',
    rule_roles: 'Роли',
    rule_user_roles: 'Роли пользователей',
    rule_user_roles_description:
      'Пользователи, назначенные на выбранные роли пользователей, могут получить доступ к этому приложению.',
    rule_organizations: 'Организации',
    rule_organizations_description:
      'Все текущие и будущие участники выбранных организаций могут получить доступ к этому приложению.',
    rule_organization_roles: 'Роли организации',
    rule_organization_roles_description:
      'Участники с выбранными ролями организации в выбранных организациях могут получить доступ к этому приложению.',
  },
  branding: {
    name: 'Брендинг',
    description: 'Настройте отображаемое имя и логотип вашего приложения на экране согласия.',
    description_third_party:
      'Настройте отображаемое имя и логотип вашего приложения на экране согласия.',
    app_logo: 'Логотип приложения',
    app_level_sie: 'Опыт входа на уровне приложения',
    app_level_sie_switch:
      'Включите опыт входа на уровне приложения и настройте брендинг для приложения. Если отключено, будет использоваться омни-опыт входа.',
    more_info: 'Дополнительная информация',
    more_info_description:
      'Предлагайте пользователям больше информации о вашем приложении на экране согласия.',
    display_name: 'Отображаемое имя',
    application_logo: 'Логотип приложения',
    application_logo_dark: 'Логотип приложения (темный)',
    brand_color: 'Цвет бренда',
    brand_color_dark: 'Цвет бренда (темный)',
    terms_of_use_url: 'URL условий использования приложения',
    privacy_policy_url: 'URL политики конфиденциальности приложения',
  },
  permissions: {
    name: 'Разрешения',
    description:
      'Выберите разрешения, которые требуются стороннему приложению для получения авторизации пользователя на доступ к определенным типам данных.',
    user_permissions: 'Персональные данные пользователя',
    organization_permissions: 'Доступ организации',
    table_name: 'Предоставление разрешений',
    field_name: 'Разрешение',
    field_description: 'Отображается на экране согласия',
    delete_text: 'Удалить разрешение',
    permission_delete_confirm:
      'Это действие отозвет предоставленные разрешения стороннему приложению, препятствуя запросу пользователя на авторизацию к определенным типам данных. Вы уверены, что хотите продолжить?',
    permissions_assignment_description:
      'Выберите разрешения, которые стороннее приложение запрашивает для авторизации пользователя к определенным типам данных.',
    user_profile: 'Данные пользователя',
    api_permissions: 'API-разрешения',
    organization: 'Разрешения организации',
    user_permissions_assignment_form_title: 'Добавить разрешения на профиль пользователя',
    organization_permissions_assignment_form_title: 'Добавить разрешения на организацию',
    api_resource_permissions_assignment_form_title: 'Добавить разрешения на ресурс API',
    user_data_permission_description_tips:
      'Вы можете изменить описание персональных данных пользователя через "Опыт входа -> Содержание -> Управление языком".',
    permission_description_tips:
      'Когда Logto используется в качестве поставщика идентификации (IdP) для аутентификации в сторонних приложениях, и пользователи запрашивают авторизацию, данное описание отображается на экране согласия.',
    user_title: 'Пользователь',
    user_description:
      'Выберите разрешения, запрошенные сторонним приложением для доступа к определенным данным пользователя.',
    grant_user_level_permissions: 'Предоставить разрешения на данные пользователя',
    organization_title: 'Организация',
    organization_description:
      'Выберите разрешения, которые запрашиваются сторонним приложением для доступа к определенным данным организации.',
    grant_organization_level_permissions: 'Предоставить разрешения на данные организации',
    oidc_title: 'OIDC',
    oidc_description:
      'Основные разрешения OIDC автоматически настраиваются для вашего приложения. Эти области (scopes) необходимы для аутентификации и не отображаются на экране согласия пользователя.',
    default_oidc_permissions: 'Разрешения OIDC по умолчанию',
    permission_column: 'Разрешение',
    guide_column: 'Руководство',
    openid_permission: 'openid',
    openid_permission_guide:
      "Необязательно для доступа к ресурсам OAuth.\nОбязательно для аутентификации OIDC. Предоставляет доступ к ID-токену и позволяет обращаться к 'userinfo_endpoint'.",
    offline_access_permission: 'offline_access',
    offline_access_permission_guide:
      'Необязательно. Получает refresh-токены для долгосрочного доступа или фоновых задач.',
  },
  roles: {
    assign_button: 'Назначить роли между машинами',
    delete_description:
      'Это действие удалит эту роль из этого приложения. Сама роль останется, но больше не будет связана с этим приложением.',
    deleted: '{{name}} успешно удалена из этого приложения machine-to-machine.',
    assign_title: 'Назначить роли между машинами для {{name}}',
    assign_subtitle:
      'Приложения типа «машина к машине» должны иметь соответствующие роли для доступа к связанным ресурсам API.',
    assign_subtitle_with_union:
      'Приложениям «машина-машина» требуются роли «машина-машина» для доступа к соответствующим ресурсам API. При назначении нескольких ролей приложение получает объединённые разрешения всех этих ролей.',
    assign_role_field: 'Назначить роли между машинами',
    role_search_placeholder: 'Поиск по названию роли',
    added_text: '{{value, number}} добавлено',
    assigned_app_count: '{{value, number}} приложений',
    confirm_assign: 'Назначить роли между машинами',
    role_assigned: 'Роль(и) успешно назначены',
    search: 'Поиск по названию роли, описанию или ID',
    empty: 'Нет доступных ролей',
  },
  secrets: {
    value: 'Значение',
    empty: 'Приложение не имеет секретов.',
    created_at: 'Создано в',
    expires_at: 'Истекает в',
    never: 'Никогда',
    create_new_secret: 'Создать новый секрет',
    delete_confirmation:
      'Это действие нельзя отменить. Вы уверены, что хотите удалить этот секрет?',
    deleted: 'Секрет был успешно удален.',
    activated: 'Секрет был успешно активирован.',
    deactivated: 'Секрет был успешно деактивирован.',
    legacy_secret: 'Устаревший секрет',
    expired: 'Истек',
    expired_tooltip: 'Секрет истек {{date}}.',
    create_modal: {
      title: 'Создать секрет приложения',
      expiration: 'Срок действия',
      expiration_description: 'Секрет истечет {{date}}.',
      expiration_description_never:
        'Секрет никогда не истечет. Мы рекомендуем установить дату истечения для повышения безопасности.',
      days: '{{count}} день',
      days_other: '{{count}} дней',
      years: '{{count}} год',
      years_other: '{{count}} лет',
      created: 'Секрет {{name}} успешно создан.',
    },
    edit_modal: {
      title: 'Изменить секрет приложения',
      edited: 'Секрет {{name}} успешно изменен.',
    },
  },
  saml_idp_config: {
    title: 'Метаданные SAML IdP',
    description:
      'Используйте следующие метаданные и сертификат, чтобы настроить SAML IdP в вашем приложении.',
    metadata_url_label: 'URL метаданных IdP',
    single_sign_on_service_url_label: 'URL сервиса единого входа',
    idp_entity_id_label: 'ID сущности IdP',
  },
  saml_idp_certificates: {
    title: 'Сертификат подписи SAML',
    expires_at: 'Истекает в',
    finger_print: 'Отпечаток',
    status: 'Статус',
    active: 'Активный',
    inactive: 'Неактивный',
  },
  saml_idp_name_id_format: {
    title: 'Формат идентификатора имени',
    description: 'Выберите формат идентификатора имени SAML IdP.',
    persistent: 'Постоянный',
    persistent_description: 'Использовать ID пользователя Logto как идентификатор имени',
    transient: 'Временный',
    transient_description: 'Использовать одноразовый ID пользователя как идентификатор имени',
    unspecified: 'Неопределенный',
    unspecified_description: 'Использовать ID пользователя Logto как идентификатор имени',
    email_address: 'Адрес электронной почты',
    email_address_description: 'Использовать адрес электронной почты как идентификатор имени',
  },
  saml_idp_authentication: {
    always_force_authn: 'Всегда принуждать к аутентификации',
    always_force_authn_description:
      'Требовать, чтобы пользователи снова входили в систему каждый раз, когда они получают доступ к этому приложению, даже если у них уже есть сессия в Logto.',
    always_force_authn_tip:
      'Когда включено, Logto всегда требует, чтобы пользователи снова входили в систему для этого приложения. Когда отключено, существующая сессия Logto используется повторно, если поставщик услуг не требует свежей аутентификации с ForceAuthn.',
  },
  saml_encryption_config: {
    encrypt_assertion: 'Зашифровать утверждение SAML',
    encrypt_assertion_description: 'Включив эту опцию, утверждение SAML будет зашифровано.',
    encrypt_then_sign: 'Зашифровать, затем подписать',
    encrypt_then_sign_description:
      'Включив эту опцию, утверждение SAML будет зашифровано, а затем подписано; иначе утверждение SAML будет подписано, а затем зашифровано.',
    certificate: 'Сертификат',
    certificate_tooltip:
      'Скопируйте и вставьте сертификат x509, который вы получили от вашего поставщика услуг, чтобы зашифровать утверждение SAML.',
    certificate_placeholder:
      '-----BEGIN CERTIFICATE-----\nMIICYDCCAcmgAwIBA...\n-----END CERTIFICATE-----\n',
    certificate_missing_error: 'Требуется сертификат.',
    certificate_invalid_format_error:
      'Обнаружен недопустимый формат сертификата. Пожалуйста, проверьте формат сертификата и попробуйте снова.',
  },
  saml_app_attribute_mapping: {
    name: 'Отображение атрибутов',
    title: 'Базовое отображение атрибутов',
    description:
      'Добавьте отображения атрибутов, чтобы синхронизировать профиль пользователя из Logto в ваше приложение.',
    col_logto_claims: 'Значение Logto',
    col_sp_claims: 'Название значения вашего приложения',
    add_button: 'Добавить еще',
    static_attributes_title: 'Статические атрибуты',
    static_attributes_description:
      'Добавьте фиксированные атрибуты, которые отправляются в каждом утверждении SAML, например постоянные значения, необходимые вашему приложению.',
  },
  concurrent_device_limit,
};

export default Object.freeze(application_details);
