const oidc_configs = {
  sessions_card_title: 'Logto 工作階段',
  sessions_card_description:
    '自訂由 Logto 授權伺服器儲存的工作階段政策。它會記錄使用者的全域驗證狀態，以啟用 SSO 並允許跨應用程式的靜默重新驗證。',
  session_max_ttl_in_days: '工作階段最長存活時間（TTL，以天計）',
  session_max_ttl_in_days_tip:
    '自建立工作階段起算的絕對存活期限上限。無論是否有活動，工作階段都會在此固定時長到期後結束。',
  cloud_private_key_rotation_notice: '在 Logto Cloud 中，私鑰輪換會在 4 小時的寬限期後生效。',
  conformance_card_title: 'OIDC 規範遵循',
  conformance_card_description: '選擇 ID 權杖和 userinfo 回應是否嚴格遵循 OIDC 標準。',
  updated_at_in_seconds: '以秒為單位傳回 `updated_at`',
  updated_at_in_seconds_description:
    '依照 OIDC 的要求，以自 Unix 紀元起算的秒數傳回 `updated_at`。此設定關閉時，Logto 沿用舊版的毫秒格式。變更此設定也會影響對應了 `updated_at` 的 SAML 應用程式。',
  demo_apps_card_title: '內建示範應用程式',
  enable_demo_apps: '啟用示範應用程式',
  demo_apps_description:
    '允許使用者透過即時預覽體驗登入流程，並測試裝置授權流程。關閉後，兩個示範頁面及其 OIDC 用戶端都會停用。',
  demo_apps_disabled_tip: '此租戶已停用示範應用程式。',
  demo_apps_settings: '前往設定',
  demo_apps_disabled: '此租戶已停用示範應用程式，無法使用即時預覽。',
};

export default Object.freeze(oidc_configs);
