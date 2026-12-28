const connector_details = {
  page_title: '連結器詳情',
  back_to_connectors: '返回連結器',
  check_readme: '檢視 README',
  settings: '通用設定',
  settings_description: '整合第三方提供者以快速進行社交登入和社交帳戶連結',
  setting_description_with_token_storage_supported:
    '整合第三方提供者以快速進行社交登入、社交帳戶連結和 API 存取。',
  email_connector_settings_description:
    '與你的電子郵件傳遞服務提供者整合，以啟用終端用戶的無密碼電子郵件註冊和登入。',
  email_sync: {
    label: '停用電子郵件同步',
    description: '開啟後，Logto 不會將提供者傳回的電子郵件地址同步至使用者個人資料。',
    tips: {
      'amazon-universal':
        'Amazon 不提供 email 欄位的驗證狀態。停用同步後，此地址只會保留在 rawData 中。',
      'azuread-universal':
        'Microsoft Graph 不提供 mail 屬性的驗證狀態，目錄管理員可將其設為任意地址。停用同步後，此地址只會保留在 rawData 中。',
      'dingtalk-web': '釘釘不提供 email 欄位的驗證狀態。停用同步後，此地址只會保留在 rawData 中。',
      'facebook-universal':
        'Facebook 不提供 email 欄位的驗證狀態。停用同步後，此地址只會保留在 rawData 中。',
      'feishu-web':
        '飛書不提供 email 欄位的驗證狀態。租戶管理員會將此地址當作聯絡資訊匯入。停用同步後，此地址只會保留在 rawData 中。',
      'naver-universal':
        'Naver 不提供 email 欄位的驗證狀態。使用者可以自行設定外部電子郵件地址。停用同步後，此地址只會保留在 rawData 中。',
      'wecom-universal':
        '企業微信不提供 email 欄位的驗證狀態。管理員或通訊錄同步作業都可以變更此地址。停用同步後，此地址只會保留在 rawData 中。',
      oauth2:
        'OAuth 2.0 沒有標準方式可指出從使用者資訊端點對應至 email 的地址是否經過驗證。停用同步後，此地址只會保留在 rawData 中。',
      saml: 'SAML 沒有標準方式可指出透過「個人資料對應」（Profile Mapping）對應至 email 的屬性是否經過驗證。停用同步後，同步的個人資料將不包含此地址。',
    },
  },
  email_sync_warning:
    '已開啟電子郵件同步。Logto 可能會根據電子郵件地址連結帳號。請確保提供者會驗證電子郵件地址是否屬於使用者本人。',
  parameter_configuration: '參數配置',
  test_connection: '測試',
  save_error_empty_config: '請輸入配置內容',
  send: '傳送',
  send_error_invalid_format: '無效輸入',
  edit_config_label: '請在此輸入您的 JSON 配置',
  test_email_sender: '測試您的郵件連結器',
  test_sms_sender: '測試您的簡訊連結器',
  test_email_placeholder: 'john.doe@example.com',
  test_sms_placeholder: '+86 131 1234 5678',
  test_message_sent: '測試訊息已傳送',
  test_sender_description:
    'Logto 使用「通用」模板進行測試。如果您的連結器正確配置，您將收到一條訊息。',
  options_change_email: '更換郵件連結器',
  options_change_sms: '更換簡訊連結器',
  connector_deleted: '成功刪除連結器',
  type_email: '郵件連結器',
  type_sms: '簡訊連結器',
  type_social: '社交連結器',
  in_used_social_deletion_description:
    '您的登入體驗正在使用這個連結器。刪除後，<name/> 登入體驗將在登入體驗設定中被刪除，再次添加需重新配置。',
  in_used_passwordless_deletion_description:
    '您的登入體驗正在使用 {{name}} 連結器。刪除後，您的登入體驗將無法正常工作，直到您解決衝突，再次添加需重新配置。',
  deletion_description: '您將刪除此連結器。此操作不可撤銷，再次添加需重新配置。',
  logto_email: {
    total_email_sent: '總發送郵件數：{{value, number}}',
    total_email_sent_tip:
      '在 Logto 中，使用 SendGrid 進行安全、穩定的內建郵件發送。完全免費使用。<a>了解更多</a>',
    hosted_email_usage: {
      daily: '每日 <value>{{usage, number}}</value> / {{limit, number}}',
      daily_unlimited: '每日 <value>{{usage, number}}</value>',
      monthly: '每月 <value>{{usage, number}}</value> / {{limit, number}}',
      monthly_unlimited: '每月 <value>{{usage, number}}</value>',
      tip: 'Free 和 Development 方案包含每日和每月的內建電子郵件服務限額。',
      email: '內建電子郵件服務',
      count_only: '超額暫不收費',
      billing_starts: '從 {{date}} 當天或之後開始的首個帳單週期起，超額郵件將收費。',
      rate: '超額每千封 {{rate}}',
      overage: '超額費用：{{cost}}',
      banner: {
        low_balance: '郵件額度即將用完。請<wallet>儲值</wallet>以便用完後繼續寄送。',
        insufficient_balance:
          '內建電子郵件服務已暫停寄送。請<wallet>儲值</wallet>以支付超額郵件費用。',
        spend_limit: '內建電子郵件服務已暫停寄送。請<wallet>查看郵件每日消費上限</wallet>。',
        approaching_both:
          '郵件額度即將用完。請<wallet>儲值並提高郵件每日消費上限</wallet>，以便額度用完後繼續寄送。',
        blocked_by_both:
          '內建電子郵件服務已暫停寄送。請<wallet>儲值並提高郵件每日消費上限</wallet>以恢復寄送。',
        approaching:
          '您即將達到 Logto 內建電子郵件服務的發送上限。<provider>連接您自己的電子郵件服務商</provider>，或<upgrade>升級您的方案</upgrade>以繼續使用 Logto 內建電子郵件服務。',
        reached:
          '您已達到 Logto 內建電子郵件服務的發送上限，這可能會中斷登入郵件。<provider>連接您自己的電子郵件服務商</provider>，或<upgrade>升級您的方案</upgrade>以繼續使用 Logto 內建電子郵件服務。',
      },
    },
    email_template_title: '郵件模板',
    template_description:
      '內置郵件使用預設模板實現無縫交付驗證郵件。無需配置，您可以自訂基本品牌資訊。',
    template_description_link_text: '查看模板',
    description_action_text: '查看模板',
    from_email_field: '發件人郵箱',
    sender_name_field: '寄件人姓名',
    sender_name_tip: '自訂郵件發件人姓名。如果未填寫，將使用「Verification」作為預設姓名。',
    sender_name_placeholder: '您的發件人姓名',
    company_information_field: '公司資訊',
    company_information_description: '在郵件底部顯示您的公司名稱、地址或郵編，以提高真實性。',
    company_information_placeholder: '您的公司基本資訊',
    email_logo_field: '郵件標誌',
    email_logo_tip: '在郵件頂部顯示您的品牌標誌。請在淺色模式和深色模式下使用相同的圖片。',
    urls_not_allowed: '不允許使用 URL',
    test_notes: 'Logto 使用「通用」模板進行測試。',
  },
  google_one_tap: {
    title: 'Google 一鍵登入',
    description: 'Google 一鍵登入 是用戶登入您網站的一種安全且簡單的方式。',
    enable_google_one_tap: '啟用 Google 一鍵登入',
    enable_google_one_tap_description:
      '在您的登入體驗中啟用 Google 一鍵登入：讓用戶在他們的裝置上已經登入 Google 帳戶時快速註冊或登入。',
    configure_google_one_tap: '配置 Google 一鍵登入',
    auto_select: '自動選擇憑證（如果可能）',
    close_on_tap_outside: '在用戶點擊/點擊外面時取消提示',
    itp_support: '啟用 <a>ITP 瀏覽器上的升級一鍵登入用戶體驗</a>',
  },
  sign_in_experience: {
    in_use: '已啟用登入',
    not_in_use: '已停用登入',
  },
  email_logs: {
    title: '電子郵件日誌',
    time: '時間',
    recipient: '收件人',
    recipient_placeholder: '依完整收件人地址搜尋',
    template_type: '範本類型',
    status: '狀態',
    status_sent: '已傳送',
    status_failed: '傳送失敗',
    language_tag: '語言',
    provider_message_id: '服務商訊息 ID',
    previous_page: '上一頁',
    next_page: '下一頁',
  },
};

export default Object.freeze(connector_details);
