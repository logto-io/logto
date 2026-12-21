const sign_up_and_sign_in = {
  identifiers_email: '邮件地址',
  identifiers_phone: '手机号码',
  identifiers_username: '用户名',
  identifiers_email_or_sms: '邮件地址或手机号码',
  identifiers_none: '无',
  and: '与',
  or: '或',
  sign_up: {
    title: '注册',
    sign_up_identifier: '注册标识',
    identifier_description: '创建新账户时，所有选定的注册标识都是必需的。',
    sign_up_authentication: '注册身份认证设置',
    verification_tip: '用户必须在注册时通过输入验证码，验证你已配置的邮箱或手机号。',
    authentication_description: '注册时，你的用户将要完成以下所有勾选的任务。',
    set_a_password_option: '创建密码',
    verify_at_sign_up_option: '注册时验证身份',
    social_only_creation_description: '（仅对社交注册用户适用）',
    collect_user_profile: '收集用户资料',
    add_profile_fields: '添加资料字段',
    profile_fields_hint: {
      not_in_list: '没有你想要的字段？',
      set_up: '立即设置',
      go_to: '其他资料字段。',
    },
  },
  sign_in: {
    title: '登录',
    sign_in_identifier_and_auth: '登录标识和身份认证设置',
    description: '用户可以使用任何可用的选项进行登录。',
    add_sign_in_method: '添加登录方式',
    add_sign_up_method: '添加注册方式',
    password_auth: '密码',
    verification_code_auth: '验证码',
    auth_swap_tip: '交换以下选项的位置即可设定它们在用户登录流程中出现的先后。',
    require_auth_factor: '请至少选择一种认证方式。',
    forgot_password: '忘记密码',
    forgot_password_description: '用户可以使用任何可用的验证方式重置密码。',
    add_verification_method: '添加验证方式',
    email_verification_code: '邮箱验证码',
    phone_verification_code: '手机验证码',
  },
  social_sign_in: {
    title: '社交登录',
    social_sign_in: '社交登录',
    description: '你已设定特定的标识。用户在通过社交连接器注册时可能会被要求提供一个对应的标识。',
    add_social_connector: '添加社交连接器',
    set_up_hint: {
      not_in_list: '没有你想要的连接器？',
      set_up_more: '立即设置',
      go_to: '其他社交连接器。',
    },
    settings_title: '社交登录体验',
    automatic_account_linking: '自动关联具有相同标识符的账户',
    automatic_account_linking_tip:
      '启用后，如果用户使用新的社交身份登录，并且有且仅有一个现有账户具有相同的标识符（例如电子邮件地址），Logto 将自动将该社交身份链接到该账户。用户不会被要求选择是否链接账户。',
    required_sign_up_identifiers: '要求用户提供缺失的注册标识符',
    required_sign_up_identifiers_tip:
      '启用后，通过社交提供商登录的用户必须填写任何缺失的必需注册标识符（例如电子邮件），才能完成登录。\n\n如果禁用，用户可以在不提供缺失标识符的情况下继续，即使社交账户没有同步它们。',
  },
  passkey_sign_in: {
    title: '通行密钥登录',
    passkey_sign_in: '通行密钥登录',
    enable_passkey_sign_in_description:
      '启用用户通过通行密钥（WebAuthn）快速安全地访问应用程序，使用生物识别或安全密钥等。',
    prompts: '通行密钥提示',
    show_passkey_button: '在登录页面显示"使用通行密钥继续"按钮',
    show_passkey_button_tip:
      '禁用"使用通行密钥继续"按钮后，登录流程将优先使用标识符，在下一步显示密码和通行密钥选项。',
    allow_autofill: '允许在标识符字段中提示和自动填充已注册的通行密钥',
  },
  tip: {
    set_a_password: '启用户名注册，必须设置密码。',
    verify_at_sign_up:
      '我们目前仅支持经过验证的邮件地址登录。如果没有验证，你的用户信息中可能出现大量无效电子邮件地址。',
    password_auth: '因注册设置里你启用了用户名密码标识。这个信息在用户登录时，属于必选项。',
    verification_code_auth:
      '因注册设置里你启用了验证码标识，验证码属于用户必选项。开启密码注册后，你可以选择关闭验证码登录。',
    email_mfa_enabled:
      '电子邮件验证码已启用为多因素身份验证，所以不能重复用于主要登录方式以确保安全。',
    phone_mfa_enabled: '手机验证码已启用为多因素身份验证，所以不能重复用于主要登录方式以确保安全。',
    delete_sign_in_method:
      '因注册设置里你启用了{{identifier}}标识。这些信息在用户登录时，属于必选项。',
    password_disabled_notification:
      '用户名注册时，"创建密码" 选项已禁用，这可能会阻止用户登录。确认后继续保存。',
  },
  advanced_options: {
    title: '高级选项',
    enable_single_sign_on: '启用企业单点登录（SSO）',
    enable_single_sign_on_description: '启用用户使用他们的企业身份进行单点登录到应用程序。',
    single_sign_on_hint: {
      prefix: '前往',
      link: '"企业 SSO"',
      suffix: '部分以设置更多企业连接器。',
    },
    show_last_sign_in_method: '显示上次登录方式',
    show_last_sign_in_method_description:
      '按应用记住用户在此浏览器上次使用的登录方式，并在对应入口旁标注。',
    show_sso_branding_before_email_match: '在邮箱域名匹配前显示 SSO 连接器名称和标识',
    show_sso_branding_before_email_match_description:
      '开启后，SSO 连接器名称和标识会在邮箱域名匹配前包含在公开登录配置中。关闭后，仅在匹配后显示。',
    enable_user_registration: '启用用户注册',
    enable_user_registration_description:
      '启用或禁用用户注册。禁用后，管理员仍然可以添加用户，但用户无法通过登录界面建立账户。',
    unknown_session_redirect_url: '未知会话重定向 URL',
    unknown_session_redirect_url_tip:
      '有时，Logto 可能无法识别用户在登录页面的会话，例如会话过期，或用户收藏或分享了登录链接。默认情况下，会出现“未知会话” 404 错误。为提升用户体验，请设置一个备用 URL ，将用户重定向回你的应用程序并重新开始身份验证。',
  },
  username_policy: {
    title: '用户名策略',
    description: '自定义用户名要求，包括长度、允许的字符以及是否区分大小写。',
    manage_button: '管理',
    modal_title: '用户名策略',
    modal_description: '为你的终端用户自定义用户名要求。',
    length: {
      title: '用户名长度',
      minimum: '最小值',
      maximum: '最大值',
      min_greater_than_max: '最小长度不能大于最大长度。',
    },
    allowed_chars: {
      title: '允许的字符类型',
      uppercase: '大写字母（A-Z）',
      lowercase: '小写字母（a-z）',
      numbers: '数字（0-9）',
      underscore: '下划线（_）',
      no_valid_leading_char: '不允许仅使用数字。请至少启用大写字母、小写字母或下划线中的一项。',
      no_char_selected: '请至少选择一种字符类型。',
    },
    case_sensitive: {
      title: '区分大小写的用户名',
      description: '将大写和小写字母视为不同。“user123”和“User123”将被视为不同的用户名。',
    },
    case_conflicts: {
      title: '检测到现有用户名冲突',
      description:
        '如果关闭区分大小写，部分用户名将发生冲突。请在保存前解决下方的 {{count}} 个冲突组。',
      sample_title: '冲突的用户名',
    },
  },
};

export default Object.freeze(sign_up_and_sign_in);
