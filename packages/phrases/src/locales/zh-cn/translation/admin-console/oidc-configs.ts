const oidc_configs = {
  sessions_card_title: 'Logto 会话',
  sessions_card_description:
    '自定义由 Logto 授权服务器存储的会话策略。它会记录用户的全局认证状态，以启用 SSO 并支持跨应用静默重新认证。',
  session_max_ttl_in_days: '会话最大生存时间（TTL，天）',
  session_max_ttl_in_days_tip:
    '从会话创建时开始计算的绝对生命周期上限。无论是否有活动，会话都会在该固定时长到期后结束。',
  cloud_private_key_rotation_notice: '在 Logto Cloud 中，私钥轮换会在 4 小时的宽限期后生效。',
  conformance_card_title: 'OIDC 规范遵循',
  conformance_card_description: '选择 ID token 和 userinfo 响应是否严格遵循 OIDC 标准。',
  updated_at_in_seconds: '以秒返回 `updated_at`',
  updated_at_in_seconds_description:
    '按 OIDC 的要求，以秒为单位返回 `updated_at`（Unix 时间戳）。此设置关闭时，Logto 沿用旧版的毫秒格式。修改此设置也会影响映射了 `updated_at` 的 SAML 应用。',
  demo_apps_card_title: '内置演示应用',
  enable_demo_apps: '启用演示应用',
  demo_apps_description:
    '允许用户通过实时预览体验登录流程，并测试设备授权流程。关闭后，两个演示页面及其 OIDC 客户端都将停用。',
  demo_apps_disabled_tip: '此租户已停用演示应用。',
  demo_apps_settings: '前往设置',
  demo_apps_disabled: '此租户已停用演示应用，无法使用实时预览。',
};

export default Object.freeze(oidc_configs);
