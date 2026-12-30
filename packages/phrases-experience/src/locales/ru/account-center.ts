/* eslint-disable max-lines -- Locale catalog mirrors the complete Account Center phrase schema. */
const account_center = {
  home: {
    title: 'Страница не найдена',
    description: 'Эта страница недоступна.',
  },
  page: {
    title: 'Аккаунт',
    security_title: 'Безопасность',
    security_description: 'Измените здесь настройки аккаунта, чтобы обеспечить его безопасность.',
    profile_title: 'Личная информация',
    profile_description: 'Измените здесь свою личную информацию.',
    sidebar_personal_info: 'Личная информация',
    sidebar_security: 'Безопасность',
    sidebar_sessions: 'Сессии',
    support: 'Поддержка',
    user_menu: 'Меню пользователя',
    sign_out: 'Выйти',
  },
  verification: {
    error_send_failed: 'Не удалось отправить код подтверждения. Попробуйте позже.',
    error_invalid_code: 'Код подтверждения недействителен или истёк.',
    error_verify_failed: 'Не удалось подтвердить. Введите код ещё раз.',
    step_up_not_completed:
      'Подтверждение личности не завершено. В ваш аккаунт не внесено никаких изменений.',
  },
  email: {
    title: 'Привязать email',
    description: 'Привяжите свой email, чтобы входить или помочь с восстановлением аккаунта.',
    verification_title: 'Введите код подтверждения email',
    verification_description: 'Код подтверждения отправлен на ваш email {{email_address}}.',
    success: 'Основной email успешно привязан.',
  },
  phone: {
    title: 'Привязать номер телефона',
    description: 'Привяжите номер телефона для входа или восстановления аккаунта.',
    verification_title: 'Введите код подтверждения SMS',
    verification_description: 'Код подтверждения отправлен на ваш телефон {{phone_number}}.',
    success: 'Основной телефон успешно привязан.',
  },
  username: {
    title: 'Установить имя пользователя',
    description: 'Имя пользователя может содержать только буквы, цифры и символы подчеркивания.',
    policy_description: '{{requirements}}',
    success: 'Имя пользователя успешно обновлено.',
  },
  security: {
    add: 'Добавить',
    change: 'Изменить',
    remove: 'Удалить',
    not_set: 'Не задано',
    social_sign_in: 'Социальный вход',
    social_not_linked: 'Не привязано',
    email_phone: 'Электронная почта / Телефон',
    email: 'Электронная почта',
    phone: 'Телефон',
    password: 'Пароль',
    configured: 'Настроено',
    not_configured: 'Не настроено',
    two_step_verification: 'Двухэтапная проверка',
    authenticator_app: 'Приложение для аутентификации',
    passkeys: 'Passkeys',
    backup_codes: 'Резервные коды',
    email_verification_code: 'Код подтверждения по электронной почте',
    phone_verification_code: 'Код подтверждения по телефону',
    passkeys_count_one: '{{count}} passkey',
    passkeys_count_few: '{{count}} passkeys',
    passkeys_count_other: '{{count}} passkeys',
    backup_codes_count_one: '{{count}} код остался',
    backup_codes_count_few: '{{count}} кода осталось',
    backup_codes_count_other: '{{count}} кодов осталось',
    manage: 'Управление',
    turn_on_2_step_verification_description:
      'Добавьте дополнительный уровень безопасности. При входе вам будет предложен второй шаг верификации.',
    two_step_verification_incomplete_description:
      'Двухэтапная верификация включена, но пока не действует.',
    two_step_verification_off_description:
      'Ваш выбор двухэтапной верификации отключен. Дополнительная верификация может по-прежнему требоваться политиками безопасности.',
    turn_off_2_step_verification: 'Отключить двухэтапную верификацию',
    turn_off_2_step_verification_description:
      'Отключение двухэтапной верификации удалит дополнительный уровень защиты вашей учётной записи при входе. Вы уверены, что хотите продолжить?',
    disable_2_step_verification: 'Отключить',
    no_verification_method_warning:
      'Настройка не завершена. Добавьте способ верификации ниже, чтобы завершить настройку двухэтапной верификации.',
    two_step_verification_load_failed:
      'Не удалось загрузить настройки двухэтапной верификации. Попробуйте еще раз.',
    two_step_verification_retry: 'Повторить',
    passkey_sign_in_prompt: 'Предлагать настроить passkey',
    passkey_sign_in_prompt_description:
      'Когда включено, вам будет предложено настроить passkey для более быстрого и безопасного входа.',
    account_removal: 'Удаление аккаунта',
    delete_your_account: 'Удалите свой аккаунт',
    delete_account: 'Удалить аккаунт',
    remove_username_confirmation_title: 'Удалить имя пользователя',
    remove_username_confirmation_description:
      'После удаления вы больше не сможете входить с этим именем пользователя. Вы уверены, что хотите продолжить?',
    remove_email_confirmation_title: 'Удалить адрес электронной почты',
    remove_email_confirmation_description:
      'После удаления вы больше не сможете входить с этим адресом электронной почты. Вы уверены, что хотите продолжить?',
    remove_phone_confirmation_title: 'Удалить номер телефона',
    remove_phone_confirmation_description:
      'После удаления вы больше не сможете входить с этим номером телефона. Вы уверены, что хотите продолжить?',
    email_removed: 'Адрес электронной почты успешно удалён.',
    phone_removed: 'Номер телефона успешно удалён.',
    username_removed: 'Имя пользователя успешно удалено.',
    remove_email_verification_code_confirmation_title:
      'Удалить код подтверждения по электронной почте',
    remove_email_verification_code_confirmation_description:
      'Вы больше не будете получать коды двухэтапной проверки на этот адрес электронной почты. Адрес электронной почты останется в вашем аккаунте.',
    remove_phone_verification_code_confirmation_title: 'Удалить код подтверждения по телефону',
    remove_phone_verification_code_confirmation_description:
      'Вы больше не будете получать коды двухэтапной проверки на этот номер телефона. Номер телефона останется в вашем аккаунте.',
    trusted_devices: {
      title: 'Доверенные устройства MFA',
      current_device: 'Текущее устройство',
      expires_on: 'Срок действия до {{date}}',
      unknown_location: 'Неизвестное местоположение',
      remove: 'Удалить',
      removed: 'Доверенное устройство успешно удалено.',
      loading: 'Загрузка...',
      empty: 'Нет доверенных устройств.',
      load_failed: 'Не удалось загрузить доверенные устройства. Повторите попытку.',
      retry: 'Повторить',
      remove_confirmation_title: 'Удалить доверенное устройство?',
      remove_confirmation_description:
        'При следующем входе на этом устройстве вам потребуется снова пройти MFA. Текущий сеанс останется активным.',
    },
    personal_access_tokens: {
      title: 'Личные токены доступа',
      description:
        'Используйте персональные токены доступа для аутентификации в API от вашего имени. Они остаются активными до истечения срока действия или отзыва, даже если вы выйдете из аккаунта или измените пароль.',
      create: 'Создать новый токен',
      created_at: 'Создан {{date}}',
      expires_on: 'Истекает {{date}}',
      expired_on: 'Истек {{date}}',
      expired: 'Истек',
      never_expires: 'Бессрочный',
      never_expires_warning:
        'У этого токена нет срока действия. Для большей безопасности создайте новый токен со сроком действия и отзовите этот.',
      rename: 'Переименовать',
      revoke: 'Отозвать',
      loading: 'Загрузка...',
      empty: 'Нет личных токенов доступа.',
      load_failed: 'Не удалось загрузить личные токены доступа. Попробуйте еще раз.',
      retry: 'Повторить',
      create_modal_title: 'Создать личный токен доступа',
      create_modal_description: 'Укажите понятное имя токена и выберите срок его действия.',
      token_name: 'Имя токена',
      token_name_placeholder: 'Мой токен',
      expiration: 'Срок действия',
      expiration_days: '{{count}} дн.',
      created_modal_title: 'Личный токен доступа создан',
      show_once_warning:
        'Вы больше не сможете увидеть этот токен. Скопируйте его сейчас и сохраните в надежном месте.',
      copied: 'Личный токен доступа скопирован.',
      rename_modal_title: 'Переименовать личный токен доступа',
      rename_modal_description: 'Введите новое имя для этого личного токена доступа.',
      renamed: 'Личный токен доступа успешно переименован.',
      revoke_confirmation_title: 'Отозвать личный токен доступа?',
      revoke_confirmation_description:
        'Любые приложения или скрипты, использующие «{{name}}», немедленно потеряют доступ. Вы уверены, что хотите продолжить?',
      revoked: 'Личный токен доступа успешно отозван.',
    },
  },
  social: {
    linked: '{{connector}} успешно привязан.',
    not_enabled:
      'Этот способ входа через социальную сеть не включён. Обратитесь к администратору за помощью.',
    removed: '{{connector}} успешно удален.',
    remove_confirmation_title: 'Удалить социальный аккаунт',
    remove_confirmation_description:
      'Если вы удалите {{connector}}, возможно, вы не сможете входить с его помощью, пока не добавите его снова.',
  },
  password: {
    title: 'Установить пароль',
    description: 'Создайте новый пароль, чтобы защитить свой аккаунт.',
    success: 'Пароль успешно обновлён.',
  },
  code_verification: {
    send: 'Отправить код подтверждения',
    resend: 'Не получили? <a>Отправить код подтверждения ещё раз</a>',
    resend_countdown: 'Не получили? Повторная отправка через {{seconds}} с.',
  },
  email_verification: {
    email_label: 'Адрес электронной почты',
  },
  phone_verification: {
    phone_label: 'Номер телефона',
  },
  mfa: {
    totp_already_added:
      'Вы уже добавили приложение для аутентификации. Пожалуйста, сначала удалите существующее.',
    totp_not_enabled:
      'Приложение для аутентификации OTP не включено. Обратитесь к администратору за помощью.',
    backup_code_already_added:
      'У вас уже есть активные резервные коды. Пожалуйста, используйте или удалите их перед созданием новых.',
    backup_code_not_enabled: 'Резервный код не включен. Обратитесь к администратору за помощью.',
    backup_code_requires_other_mfa:
      'Резервные коды требуют предварительной настройки другого метода MFA.',
    passkey_not_enabled: 'Passkey не включен. Обратитесь к администратору за помощью.',
    passkey_already_registered:
      'Этот passkey уже зарегистрирован в вашем аккаунте. Пожалуйста, используйте другой аутентификатор.',
  },
  update_success: {
    default: {
      title: 'Обновлено!',
      description: 'Ваша информация была обновлена.',
    },
    email: {
      title: 'Электронная почта обновлена!',
      description: 'Ваш адрес электронной почты был успешно обновлен.',
    },
    phone: {
      title: 'Номер телефона обновлен!',
      description: 'Ваш номер телефона был успешно обновлен.',
    },
    username: {
      title: 'Имя пользователя изменено!',
      description: 'Ваше имя пользователя было успешно обновлено.',
    },
    password: {
      title: 'Пароль изменен!',
      description: 'Ваш пароль был успешно обновлен.',
    },
    totp: {
      title: 'Приложение для аутентификации добавлено!',
      description: 'Ваше приложение для аутентификации было успешно привязано к вашему аккаунту.',
    },
    totp_replaced: {
      title: 'Приложение для аутентификации заменено!',
      description: 'Ваше приложение для аутентификации было успешно заменено.',
    },
    backup_code: {
      title: 'Резервные коды созданы!',
      description: 'Ваши резервные коды сохранены. Храните их в надежном месте.',
    },
    passkey: {
      title: 'Passkey добавлен!',
      description: 'Ваш passkey был успешно привязан к вашему аккаунту.',
    },
    social: {
      title: 'Социальный аккаунт привязан!',
      description: 'Ваш социальный аккаунт был успешно привязан.',
    },
  },
  backup_code: {
    title: 'Резервные коды',
    description:
      'Вы можете использовать один из этих резервных кодов для доступа к своей учетной записи, если у вас возникнут проблемы при двухэтапной проверке другими способами. Каждый код можно использовать только один раз.',
    copy_hint: 'Обязательно скопируйте их и сохраните в надежном месте.',
    generate_new_title: 'Сгенерировать новые резервные коды',
    generate_new: 'Сгенерировать новые резервные коды',
  },
  passkey: {
    title: 'Passkeys',
    added: 'Добавлен: {{date}}',
    last_used: 'Последнее использование: {{date}}',
    never_used: 'Никогда',
    unnamed: 'Безымянный passkey',
    renamed: 'Passkey успешно переименован.',
    deleted: 'Passkey успешно удалён.',
    add_another_title: 'Добавить другой passkey',
    add_another_description:
      'Зарегистрируйте свой passkey с помощью биометрии устройства, ключей безопасности (например, YubiKey) или других доступных методов.',
    add_passkey: 'Добавить passkey',
    delete_confirmation_title: 'Удалить ваш passkey',
    delete_confirmation_description:
      'Если вы удалите этот passkey, вы не сможете использовать его для проверки.',
    rename_passkey: 'Переименовать passkey',
    rename_description: 'Введите новое имя для этого passkey.',
    name_this_passkey: 'Назвать этот passkey устройства',
    name_passkey_description:
      'Вы успешно подтвердили это устройство для двухэтапной аутентификации. Настройте имя, чтобы различать ключи, если их несколько.',
    name_input_label: 'Имя',
  },
  sessions: {
    page_title: 'Сессии',
    page_description: 'Управляйте активными сессиями и авторизованными сторонними приложениями.',
    title: 'Сессии',
    current_session: 'Текущая сессия',
    signed_in_at: 'Вход выполнен {{date}}',
    revoke_session: 'Выйти',
    revoke_session_title: 'Завершить сессию',
    revoke_session_description:
      'Это завершит сессию и отзовёт весь связанный доступ. Вы уверены, что хотите продолжить?',
    no_other_sessions: 'Нет других активных сессий.',
    loading: 'Загрузка...',
    third_party_apps_title: 'Сторонние приложения',
    no_third_party_apps: 'Нет авторизованных сторонних приложений.',
    third_party_apps_load_failed: 'Не удалось загрузить сторонние приложения. Повторите попытку.',
    granted_at: 'Авторизовано {{date}}',
    no_active_device_authorizations: 'Нет активных авторизаций на устройствах',
    organizations: 'Организации:',
    show_more: 'Показать ещё {{count}}',
    show_less: 'Свернуть',
    revoke_access: 'Отозвать доступ',
    revoke_access_title: 'Отозвать доступ?',
    revoke_access_label: 'Отозвать доступ приложения {{app}} к организации {{organization}}',
    revoke_access_description:
      'Приложение {{app}} потеряет доступ к организации {{organization}} на всех устройствах. Ваше членство и разрешения на доступ к личному аккаунту и другим организациям не изменятся.',
    revoke_all: 'Отозвать весь доступ',
    revoke_all_title: 'Отозвать весь доступ?',
    revoke_all_description:
      'Приложение {{app}} потеряет доступ к вашему аккаунту на всех устройствах и все разрешения на доступ к организациям. Вы останетесь в системе. Чтобы восстановить доступ, потребуется повторно авторизовать приложение.',
    revoke_personal_description:
      'Приложение {{app}} потеряет доступ к вашему аккаунту на всех устройствах. Вы останетесь в системе. Чтобы восстановить доступ, потребуется повторно авторизовать приложение.',
    revoke_organizations_description:
      'Будут удалены все выданные вами разрешения на доступ приложения {{app}} к организациям: {{organizations}}. Чтобы восстановить доступ, потребуется повторно авторизовать приложение.',
    token_warning:
      'Ранее выданные токены доступа могут оставаться действительными до истечения срока действия.',
    dynamic_app: 'Динамическое приложение',
    client_id: 'ID клиента: {{clientId}}',
    revoke_grant: 'Удалить',
    revoke_grant_title: 'Удалить доступ стороннего приложения',
    revoke_grant_description:
      'Это отзовёт доступ, предоставленный этому приложению. Ранее выданные токены доступа могут оставаться действительными до истечения срока их действия. Вы уверены, что хотите продолжить?',
    revoke_grant_failed: 'Не удалось отозвать некоторые разрешения. Пожалуйста, попробуйте снова.',
  },
};

export default Object.freeze(account_center);
/* eslint-enable max-lines */
