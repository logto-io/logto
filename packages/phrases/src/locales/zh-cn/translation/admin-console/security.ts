const security = {
  page_title: '安全',
  title: '安全',
  subtitle: '配置高级保护以防御复杂攻击。',
  tabs: {
    captcha: '验证码',
    password_policy: '密码策略',
    blocklist: '阻止列表',
    general: '常规',
    test_identifiers: '测试标识符',
  },
  bot_protection: {
    title: '机器人保护',
    description: '启用验证码以阻止注册、登录和密码恢复中的自动化威胁。',
    captcha: {
      title: '验证码',
      placeholder: '选择一个验证码提供商并设置集成。',
      add: '添加验证码',
    },
    settings: '设置',
    enable_captcha: '启用验证码',
    enable_captcha_description: '为注册、登录和密码恢复流程启用验证码验证。',
  },
  create_captcha: {
    setup_captcha: '设置验证码',
  },
  captcha_providers: {
    recaptcha_enterprise: {
      name: 'reCAPTCHA Enterprise',
      description:
        '谷歌的企业级验证码解决方案，提供先进的威胁检测和详细的安全分析，以保护你的网站免受欺诈活动的侵害。',
    },
    turnstile: {
      name: 'Cloudflare 验证',
      description:
        'Cloudflare 的智能验证码替代方案，提供非侵入性的机器人保护，同时确保无视觉难题的无缝用户体验。',
    },
    cap: {
      name: 'Cap',
      description:
        '开源、可自托管的工作量证明验证码，无需视觉谜题或第三方服务，适合无法访问其他验证码服务的地区。',
    },
    geetest: {
      name: 'GeeTest',
      description: '极验自适应验证码，提供本地化验证体验，在中国大陆访问稳定。',
    },
    friendly_captcha: {
      name: 'Friendly Captcha',
      description: '注重隐私且符合 GDPR 的工作量证明验证码，无需视觉谜题。',
    },
    fcaptcha: {
      name: 'FCaptcha',
      description: '自托管的无感验证码，在后台检测机器人，不打断用户操作。',
    },
  },
  captcha_details: {
    back_to_security: '返回安全',
    page_title: '验证码详情',
    check_readme: '查看 README',
    options_change_captcha: '更改验证码提供商',
    connection: '连接',
    description: '配置你的验证码连接。',
    site_key: '站点密钥',
    secret_key: '秘密密钥',
    project_id: '项目 ID',
    domain: '域名（可选）',
    domain_placeholder: 'www.google.com（默认）或 recaptcha.net',
    recaptcha_key_id: 'reCAPTCHA 密钥 ID',
    recaptcha_api_key: '项目的 API 密钥',
    cap_endpoint: 'Cap 端点',
    cap_endpoint_placeholder: 'https://cap.example.com',
    cap_endpoint_http_notice:
      '此端点使用 HTTP，仅适用于本地开发。浏览器会拦截 HTTPS 登录页发出的 HTTP 请求，且密钥将以明文传输。生产环境请使用 HTTPS。',
    geetest_captcha_id: '验证 ID',
    geetest_captcha_key: '验证密钥',
    friendly_captcha_api_key: 'API 密钥',
    friendly_captcha_api_endpoint: 'API 端点',
    friendly_captcha_api_endpoint_global: '全球',
    friendly_captcha_api_endpoint_eu: '欧盟',
    fcaptcha_endpoint: 'FCaptcha 端点',
    fcaptcha_endpoint_placeholder: 'https://fcaptcha.example.com',
    fcaptcha_endpoint_error:
      '请输入 HTTP 或 HTTPS 基础 URL，不得包含凭据、查询参数、片段或通配符。',
    deletion_description: '你确定要删除此验证码提供商吗？',
    captcha_deleted: '验证码提供商删除成功',
    setup_captcha: '设置验证码',
    mode: '验证模式',
    mode_invisible: '无感验证',
    mode_checkbox: '复选框验证',
    mode_notice:
      '验证模式在 Google Cloud Console 的 reCAPTCHA 密钥设置中定义。更改此处的模式需要匹配的密钥类型。',
    score_threshold: '分数阈值',
    score_threshold_description:
      '低于阈值的分数将被拒绝。0.0 允许所有分数，1.0 只允许满分。默认值为 0.5。',
    score_threshold_error: '分数阈值必须在 0 到 1 之间。',
  },
  password_policy: {
    password_requirements: '密码要求',
    password_requirements_description: '增强密码要求以防止凭证填充和弱密码攻击。',
    minimum_length: '最小长度',
    minimum_length_description: 'NIST 建议在 Web 产品中使用至少 8 个字符。',
    minimum_length_error: '最小长度必须在 {{min}} 和 {{max}} 之间（包括 {{min}} 和 {{max}}）。',
    minimum_required_char_types: '最小要求字符类型',
    minimum_required_char_types_description:
      '字符类型：大写字母（A-Z），小写字母（a-z），数字（0-9）以及特殊字符（{{symbols}}）。',
    password_rejection: '密码拒绝',
    compromised_passwords: '拒绝已泄露的密码',
    breached_passwords: '泄露的密码',
    breached_passwords_description: '拒绝之前在泄露数据库中发现的密码。',
    restricted_phrases: '限制低安全性短语',
    restricted_phrases_tooltip: '密码应避免使用这些短语，除非结合 3 个或更多额外字符。',
    repetitive_or_sequential_characters: '重复或连续字符',
    repetitive_or_sequential_characters_description: '例如，“AAAA”、“1234”和“abcd”。',
    user_information: '用户信息',
    user_information_description: '例如，电子邮件地址，电话号码，用户名等。',
    custom_words: '自定义词汇',
    custom_words_description: '个性化上下文相关的词汇，不区分大小写，每行一个。',
    custom_words_placeholder: '您的服务名称，公司名称等。',
    password_expiration: '密码过期',
    password_expiration_description:
      '要求用户在设定的天数后重置密码。通过 SSO 或通行密钥登录的用户不受影响。',
    enable_password_expiration: '启用密码过期',
    enable_password_expiration_description:
      '要求用户定期重置密码。对于没有记录密码更改日期的现有用户，将从此策略启用之日起进行评估。',
    enable_password_expiration_tip:
      '只有在登录体验中配置至少一种带有有效连接器的忘记密码方式后，才能启用密码过期。',
    expiration_period: '密码有效期限（天）',
    expiration_period_description: '密码在过期前保持有效的天数。',
    expiration_period_error: '密码有效期限必须在 {{min}} 到 {{max}} 天之间。',
    password_expiration_recovery_reminder:
      '部分用户可能没有电子邮箱或电话号码来接收密码恢复验证码，因此无法重置已过期的密码。请在注册时要求提供电子邮箱或电话号码，以确保每位用户都能恢复其密码。',
  },
  verification_code_policy: {
    card_title: '验证码',
    card_description: '配置登录、注册和密码重置流程中验证码的过期时长和最大重试次数。',
    managed_sms_notice:
      '短信验证码遵循短信连接器的限制：有效期 {{duration}}，最多尝试 {{attempts}} 次。以下设置仅适用于邮件验证码。',
    enable: {
      title: '自定义验证码设置',
      description: '允许自定义验证码的过期时长和最大重试次数。',
    },
    expiration_duration: {
      title: '过期时长（秒）',
      description: '验证码发送后保持有效的时长（秒）。',
      error_message: '过期时长必须在 60 到 3600 秒之间。',
    },
    max_retry_attempts: {
      title: '最大重试次数',
      description: '验证码失效前允许的最大验证失败次数。',
      error_message: '最大重试次数必须在 1 到 100 之间。',
    },
  },

  test_identifiers: {
    description:
      '为特定的邮箱地址和手机号码设置固定验证码，例如用于应用商店审核人员和自动化测试。Logto 不会向其发送消息。固定验证码不能用于 MFA。',
    warning:
      '任何知道验证码的人都可以登录对应的账户。请仅添加为测试而创建的账户的标识符，并在不再需要时将其移除。',
    identifier: '邮箱地址或带国家/地区代码的手机号码',
    code: '6 位验证码',
    expires_at: '过期日期（可选）',
    add: '添加测试标识符',
    identifier_error: '请输入有效的邮箱地址或手机号码。',
    duplicate_error: '该标识符已添加。',
    code_error: '验证码必须为 6 位数字。',
  },
  sentinel_policy: {
    card_title: '标识符锁定',
    card_description:
      '锁定对所有用户默认可用，但你可以自定义以获得更多控制权。\n\n在多次身份验证失败（例如，连续密码错误或验证码错误）后临时锁定标识符，以防止暴力破解访问。',
    enable_sentinel_policy: {
      title: '自定义锁定体验',
      description: '允许自定义锁定前的最大失败登录尝试次数、锁定持续时间及立即手动解锁。',
    },
    max_attempts: {
      title: '最大失败尝试次数',
      description: '在达到一小时内最大失败登录尝试次数后，暂时锁定标识符。',
      error_message: '最大失败尝试次数必须大于 0。',
    },
    lockout_duration: {
      title: '锁定时长（分钟）',
      description: '在超过最大失败尝试次数限制后，阻止登录一段时间。',
      error_message: '锁定时长必须至少为 1 分钟。',
    },
    manual_unlock: {
      title: '手动解锁',
      description: '通过确认用户身份并输入其标识符或用户 ID 立即解锁用户。',
      unblock_by_identifiers: '通过标识符或用户 ID 解锁',
      modal_description_1:
        '由于多次登录/注册或安全验证失败，标识符或用户 ID 已被暂时锁定。为保证安全，访问将在锁定时长后自动恢复。',
      modal_description_2: ' 仅在确认用户身份并确保无未经授权的访问尝试后手动解锁。',
      placeholder: '输入标识符或用户 ID（电子邮件地址 / 电话号码 / 用户名 / 用户 ID）',
      confirm_button_text: '立即解锁',
      success_toast: '解锁成功',
      duplicate_identifier_error: '标识符或用户 ID 已添加',
      empty_identifier_error: '请输入至少一个标识符或用户 ID',
    },
  },
  blocklist: {
    card_title: '电子邮件阻止列表',
    card_description: '通过阻止高风险或不受欢迎的电子邮件地址来控制用户群。',
    custom_email_allowlist: {
      title: '允许自定义电子邮件地址',
      description:
        '添加规则，仅允许特定的电子邮件域名、电子邮件地址或通配符模式用于新注册和新绑定的电子邮件。例如：bar@example.com、@example.com、foo*@example.com、*@example.com。gmail.com 和 googlemail.com 域名会被视为等效，且本地部分中的点号会被忽略，因此 foo.bar@gmail.com 与 foobar@googlemail.com 匹配。',
      placeholder: '输入电子邮件地址、域名或通配符模式',
      duplicate_error: '电子邮件地址、域名或通配符电子邮件地址模式已添加',
      invalid_format_error:
        '必须是有效的电子邮件地址（bar@example.com）、域名（@example.com）或通配符电子邮件地址模式（foo*@example.com，*@example.com）',
      warnings: {
        identical_entries: '部分允许列表条目也存在于阻止规则中。匹配的电子邮件仍可能被阻止。',
        blocked_exact_email: '部分精确电子邮件允许条目匹配了阻止规则。匹配的电子邮件仍可能被阻止。',
        blocked_subaddressing: '部分允许列表条目包含加号（+），但电子邮件子地址已被阻止。',
        effectively_unusable: '根据这些检查，当前允许列表可能无法让任何新的电子邮件通过。',
      },
    },
    disposable_email: {
      title: '阻止一次性电子邮件地址',
      description:
        '启用此功能以拒绝使用一次性或临时电子邮件地址的注册尝试，这可以防止垃圾邮件并提高用户质量。',
    },
    email_subaddressing: {
      title: '阻止电子邮件子地址',
      description:
        '启用以拒绝使用加号（+）和附加字符（例如，user+alias@foo.com）的电子邮件子地址进行的注册尝试。',
    },
    custom_email_address: {
      title: '阻止自定义电子邮件地址',
      description:
        '添加规则，阻止特定的电子邮件域名、电子邮件地址或通配符模式通过 UI 注册或链接。例如：bar@example.com、@example.com、foo*@example.com、*@example.com。gmail.com 和 googlemail.com 域名会被视为等效，且本地部分中的点号会被忽略，因此 foo.bar@gmail.com 与 foobar@googlemail.com 匹配。',
      placeholder: '输入电子邮件地址、域名或通配符模式',
      duplicate_error: '电子邮件地址、域名或通配符电子邮件地址模式已添加',
      invalid_format_error:
        '必须是有效的电子邮件地址（bar@example.com）、域（@example.com）或通配符电子邮件地址模式（foo*@example.com，*@example.com）',
    },
  },
};

export default Object.freeze(security);
