const connectors = {
  page_title: '连接器',
  title: '连接器',
  subtitle: '设置连接器，开启无密码和社交登录',
  create: '添加社交连接器',
  config_sie_notice: '你已经配置了社交连接器，记得在<a>{{link}}</a>上添加使之生效。',
  config_sie_link_text: '登录体验',
  tab_email_sms: '短信和邮件连接器',
  tab_social: '社交连接器',
  connector_name: '连接器名称',
  demo_tip: '演示连接器仅用于演示且最多只能发送 100 条消息，不建议在生产环境中部署。',
  social_demo_tip: '演示连接器仅用于演示目的，不建议在生产环境中部署。',
  connector_type: '类型',
  placeholder_title: '社交连接器',
  placeholder_description:
    'Logto 提供了许多广泛使用的社交登录连接器，同时你还可以使用标准协议创建自己的连接器。',
  save_and_done: '保存并完成',
  sms: {
    setup: '使用 Logto 内置服务或第三方服务商发送短信验证码。<a>了解更多</a>',
    external_setup: '连接短信服务商以发送验证码。<a>了解更多</a>',
    charge:
      '此测试会实际发送一条短信。服务商接受发送请求时，我们就会从你的预付余额中扣费，即使短信最终未能送达。由于测试验证码不会被验证，Twilio Verify 验证费稍后会退还。',
    rate: '{{country}} · 每条短信 {{price}}',
    accepted: '服务商已接受请求',
    test_success: '请在手机上查收测试短信。',
    test_rejected: '测试短信发送被拒绝。请检查手机号码或稍后重试。',
    paused: '由于每日限额为 $0，短信发送已暂停。',
    limit: '今日剩余预算不足以支付这条短信的费用。每日支出会在 UTC 00:00 重置。',
    balance: '你的预付余额不足以支付这条短信的费用。',
    disabled: '尚未启用向 {{country}} 发送短信的功能。',
    unsaved: '请先保存或放弃对 {{country}} 的更改，再发送测试短信。',
    unsupported: '不支持向 {{country}} 发送短信。',
    plan: '使用内置短信服务需要 Pro 或 Enterprise 套餐。',
    admin: '请联系租户管理员更改此设置。',
    edit_limit: '编辑限额',
    enable: '启用该国家',
    coverage: '查看支持的国家',
    verification_limits: '验证码有效期为 {{duration}}，最多可尝试 {{attempts}} 次。',
  },
  type: {
    email: '邮件连接器',
    sms: '短信连接器',
    social: '社交连接器',
  },
  setup_title: {
    email: '设置邮件连接器',
    sms: '设置短信连接器',
    social: '添加社交连接器',
  },
  guide: {
    subtitle: '参考以下步骤完成你的连接器设置',
    general_setting: '通用设置',
    parameter_configuration: '参数配置',
    test_connection: '连接测试',
    name: '社交登录按钮的名称',
    name_placeholder: '输入社交登录按钮的名称',
    name_tip: '按钮上将展示「通过 {{name}} 继续」。名字不宜过长而导致信息无法展示完整。',
    connector_logo: '连接器 logo',
    connector_logo_tip: '该 logo 将显示在连接器登录按钮上。',
    target: '身份提供商名称',
    target_placeholder: '输入身份提供商的名称',
    target_tip: '在“身份供应商名称”字段中输入唯一的标识符字符串，用于区分社交身份来源。',
    target_tip_standard:
      '在“身份供应商名称”字段中输入唯一的标识符字符串，用于区分社交身份来源。注意，在连接器创建成功后，无法再次修改此设置。',
    target_tooltip:
      'Logto 社交连接器的「target」指的是社交身份的「来源」。在 Logto 的设计里，我们不允许某一平台的连接器中有相同的「target」以避免身份的冲突。在添加连接器时，你需要格外小心，我们「不允许」用户在创建之后更改「target」的值。<a>了解更多</a>',
    target_conflict:
      '此「身份供应商名称」值与现有的 <span>name</span> 连接器相同。使用相同的身份供应商名称会导致不符合预期的登录行为，用户可能通过两个不同的连接器访问同一个帐户。',
    target_conflict_line2:
      '如果你想替换当前的连接器，并连接相同的身份提供商（IdP），以便先前的用户可以直接登录而无需重新注册，请先删除 <span>name</span> 连接器，再创建一个新的连接器并使用相同的「身份供应商名称」值。',
    target_conflict_line3: '如果你想连接一个新的身份验证提供程序，请修改「身份供应商名称」并继续。',
    config: '粘贴你的 JSON 代码',
    sync_profile: '开启用户资料同步',
    sync_profile_only_at_sign_up: '首次注册时同步',
    sync_profile_each_sign_in: '每次登录时同步',
    sync_profile_tip: '同步用户的用户名、头像等个人资料信息',
    skip_mfa: {
      title: '跳过 MFA',
      description:
        '使用此连接器时，跳过常规 MFA 验证和绑定。用户或组织明确设置的 MFA 要求、自适应 MFA 和应用请求的 MFA 仍然生效。',
    },
    enable_token_storage: {
      title: '存储令牌以进行持久的 API 访问',
      description:
        '将访问令牌和刷新令牌存储在 Secret Vault 中。允许在不反复获得用户同意的情况下自动调用 API。例如：让你的 AI 代理在持久授权下添加事件到 Google 日历。<a>了解如何调用第三方 API</a>',
    },
    callback_uri: '重定向 URI（回调 URI）',
    callback_uri_description:
      '重定向 URI 是社交授权后用户被重定向到的地址。请将显示的所有 URI 添加到 IdP 的配置中。',
    callback_uri_custom_domain_description:
      '如果你在 Logto 中使用多个<a>自定义域名</a>，务必将所有对应的回调 URI 都添加到 IdP 中，以确保社交登录在每个域名上都能正常工作。\n\n默认的 Logto 域名 (*.logto.app) 始终有效，只有在你也希望支持该域名下的登录时才需要包含它。',
    acs_url: '断言消费服务 URL',
  },
  platform: {
    universal: '通用',
    web: '网页',
    native: '原生',
  },
  add_multi_platform: '支持多平台，选择一个平台继续',
  drawer_title: '连接器配置指南',
  drawer_subtitle: '参考以下步骤完善或修改你的连接器设置',
  unknown: '未知连接器',
  standard_connectors: '标准连接器',
  create_form: {
    third_party_connectors:
      '集成第三方提供商以实现快速社交登录、社交账户绑定和 API 访问。 <a>了解更多</a>',
    email_connector_upsell: {
      title: 'Logto 内置邮件服务',
      description: '零配置邮件发送，开箱即用即可发送验证码和魔法链接。',
    },
    standard_connectors: '或者你可以通过标准协议定制你的社交连接器。',
  },
};

export default Object.freeze(connectors);
