const connector_details = {
  page_title: '连接器详情',
  back_to_connectors: '返回连接器',
  check_readme: '查看 README',
  settings: '通用设置',
  settings_description: '集成第三方提供商以快速实现社交登录和社交账户关联',
  setting_description_with_token_storage_supported:
    '集成第三方提供商以快速实现社交登录、社交账户关联和 API 访问。',
  email_connector_settings_description:
    '与电子邮件传递提供商集成，以启用无密码电子邮件注册和终端用户登录功能。',
  email_sync: {
    label: '禁用电子邮件同步',
    description: '开启后，Logto 不会将提供商返回的电子邮件地址同步到用户资料。',
    tips: {
      'amazon-universal':
        'Amazon 不提供 email 字段的验证状态。禁用同步后，该地址仅保留在 rawData 中。',
      'azuread-universal':
        'Microsoft Graph 不提供 mail 属性的验证状态，目录管理员可将其设为任意地址。禁用同步后，该地址仅保留在 rawData 中。',
      'dingtalk-web': '钉钉不提供 email 字段的验证状态。禁用同步后，该地址仅保留在 rawData 中。',
      'facebook-universal':
        'Facebook 不提供 email 字段的验证状态。禁用同步后，该地址仅保留在 rawData 中。',
      'feishu-web':
        '飞书不提供 email 字段的验证状态。该地址由租户管理员作为联系信息导入。禁用同步后，该地址仅保留在 rawData 中。',
      'naver-universal':
        'Naver 不提供 email 字段的验证状态。用户可以自行设置外部电子邮件地址。禁用同步后，该地址仅保留在 rawData 中。',
      'wecom-universal':
        '企业微信不提供 email 字段的验证状态。管理员或通讯录同步均可更改该地址。禁用同步后，该地址仅保留在 rawData 中。',
      oauth2:
        'OAuth 2.0 没有标准方式来标明从用户信息端点映射到 email 的地址是否经过验证。禁用同步后，该地址仅保留在 rawData 中。',
      saml: 'SAML 没有标准方式来标明通过「资料映射」（Profile Mapping）映射到 email 的属性是否经过验证。禁用同步后，同步的用户资料中将不含该地址。',
    },
  },
  email_sync_warning:
    '电子邮件同步已开启。Logto 可能会根据电子邮件地址关联账户。请确保提供商会验证电子邮件地址是否属于用户本人。',
  parameter_configuration: '参数配置',
  test_connection: '测试',
  save_error_empty_config: '请输入配置内容',
  send: '发送',
  send_error_invalid_format: '无效输入',
  edit_config_label: '请在此输入你的 JSON 配置',
  test_email_sender: '测试你的邮件连接器',
  test_sms_sender: '测试你的短信连接器',
  test_email_placeholder: 'john.doe@example.com',
  test_sms_placeholder: '+86 131 1234 5678',
  test_message_sent: '测试信息已发送',
  test_sender_description:
    'Logto 使用 "Generic" 模板进行测试。如果你的连接器正确配置，你将收到一条消息。',
  options_change_email: '更换邮件连接器',
  options_change_sms: '更换短信连接器',
  connector_deleted: '成功删除连接器',
  type_email: '邮件连接器',
  type_sms: '短信连接器',
  type_social: '社交连接器',
  in_used_social_deletion_description:
    '你的登录体验正在使用这个连接器。删除后，<name/> 登录体验将在登录体验设置中被删除，再次添加需重新配置。',
  in_used_passwordless_deletion_description:
    '你的登录体验正在使用 {{name}} 连接器。删除后，你的登录体验将无法正常工作，直到你解决冲突，再次添加需重新配置。',
  deletion_description: '你将删除此连接器。此操作不可撤销，再次添加需重新配置。',
  logto_email: {
    total_email_sent: '已发送邮件总数: {{value, number}}',
    total_email_sent_tip:
      'Logto 使用 SendGrid 进行安全稳定的内置电子邮件功能。此功能完全免费使用。<a>了解更多</a>',
    hosted_email_usage: {
      daily: '每日 <value>{{usage, number}}</value> / {{limit, number}}',
      daily_unlimited: '每日 <value>{{usage, number}}</value>',
      monthly: '每月 <value>{{usage, number}}</value> / {{limit, number}}',
      monthly_unlimited: '每月 <value>{{usage, number}}</value>',
      tip: 'Free 和 Development 方案包含每日和每月的内置邮件服务限额。',
      email: '内置邮件服务',
      count_only: '超额暂不收费',
      billing_starts: '从 {{date}} 当天或之后开始的首个账期起，超额邮件将收费。',
      rate: '超额每千封 {{rate}}',
      overage: '超额费用：{{cost}}',
      banner: {
        low_balance: '邮件额度即将用完。请<wallet>充值</wallet>，以便额度用完后继续发送。',
        insufficient_balance: '内置邮件服务已暂停发送。请<wallet>充值</wallet>以支付超额邮件费用。',
        spend_limit: '内置邮件服务已暂停发送。请<wallet>查看邮件每日消费上限</wallet>。',
        approaching_both:
          '邮件额度即将用完。请<wallet>充值并提高邮件每日消费上限</wallet>，以便额度用完后继续发送。',
        blocked_by_both:
          '内置邮件服务已暂停发送。请<wallet>充值并提高邮件每日消费上限</wallet>以恢复发送。',
        approaching:
          '您即将达到 Logto 内置邮件服务的发送上限。<provider>连接您自己的电子邮件服务商</provider>，或<upgrade>升级您的方案</upgrade>以继续使用 Logto 内置邮件服务。',
        reached:
          '您已达到 Logto 内置邮件服务的发送上限，这可能会中断登录邮件。<provider>连接您自己的电子邮件服务商</provider>，或<upgrade>升级您的方案</upgrade>以继续使用 Logto 内置邮件服务。',
      },
    },
    email_template_title: '电子邮件模板',
    template_description:
      '内置电子邮件使用默认模板，无需配置即可无缝发送验证电子邮件。您可以自定义基本品牌信息。',
    template_description_link_text: '查看模板',
    description_action_text: '查看模板',
    from_email_field: '发件人电子邮件',
    sender_name_field: '发件人姓名',
    sender_name_tip: '自定义电子邮件的发件人姓名。如果留空，则默认使用「Verification」作为名称。',
    sender_name_placeholder: '发件人姓名',
    company_information_field: '公司信息',
    company_information_description: '在电子邮件底部显示您公司的名称、地址或邮编，以增强真实性。',
    company_information_placeholder: '你公司的基本信息',
    email_logo_field: '电子邮件标志',
    email_logo_tip: '在电子邮件顶部显示你的品牌标志。对浅色模式和深色模式使用相同的图像。',
    urls_not_allowed: '不允许使用 URL',
    test_notes: 'Logto 使用 "通用" 模板进行测试。',
  },
  google_one_tap: {
    title: 'Google 一键登录',
    description: 'Google 一键登录是一种安全且方便的方式，用户可以用它登录你的网站。',
    enable_google_one_tap: '启用 Google 一键登录',
    enable_google_one_tap_description:
      '在你的登录体验中启用 Google 一键登录：如果用户已经在设备上登录，可以让他们快速注册或登录。',
    configure_google_one_tap: '配置 Google 一键登录',
    auto_select: '如果可能，自动选择凭据',
    close_on_tap_outside: '如果用户点击/点击外部则取消提示',
    itp_support: '启用 <a>在 ITP 浏览器上升级的一键登录 UX</a>',
  },
  sign_in_experience: {
    in_use: '已启用用于登录',
    not_in_use: '已禁用用于登录',
  },
  email_logs: {
    title: '邮件日志',
    time: '时间',
    recipient: '收件人',
    recipient_placeholder: '按完整收件人地址搜索',
    template_type: '模板类型',
    status: '状态',
    status_sent: '已发送',
    status_failed: '发送失败',
    language_tag: '语言',
    provider_message_id: '服务商消息 ID',
    previous_page: '上一页',
    next_page: '下一页',
  },
};

export default Object.freeze(connector_details);
