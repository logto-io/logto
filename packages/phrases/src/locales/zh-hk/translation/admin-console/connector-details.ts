const connector_details = {
  page_title: '連接器詳情',
  back_to_connectors: '返回連接器',
  check_readme: '查看 README',
  settings: '通用設置',
  settings_description: '整合第三方提供商，快速進行社交登入和社交帳戶連接',
  setting_description_with_token_storage_supported:
    '整合第三方提供商，快速進行社交登入、社交帳戶連接及 API 存取。',
  email_connector_settings_description:
    '與你的電子郵件發送服務供應商集成，以便為最終用戶提供無密碼的電子郵件註冊和登錄功能。',
  email_sync: {
    label: '停用電子郵件同步',
    description: '開啟後，Logto 不會將供應商傳回的電子郵件地址同步至用戶個人資料。',
    tips: {
      'amazon-universal':
        'Amazon 不提供 email 欄位的驗證狀態。停用同步後，此地址只會保留在 rawData 中。',
      'azuread-universal':
        'Microsoft Graph 不提供 mail 屬性的驗證狀態，目錄管理員可將其設為任何地址。停用同步後，此地址只會保留在 rawData 中。',
      'dingtalk-web': '釘釘不提供 email 欄位的驗證狀態。停用同步後，此地址只會保留在 rawData 中。',
      'facebook-universal':
        'Facebook 不提供 email 欄位的驗證狀態。停用同步後，此地址只會保留在 rawData 中。',
      'feishu-web':
        '飛書不提供 email 欄位的驗證狀態。租戶管理員會將此地址作為聯絡資料匯入。停用同步後，此地址只會保留在 rawData 中。',
      'naver-universal':
        'Naver 不提供 email 欄位的驗證狀態。用戶可以自行設定外部電子郵件地址。停用同步後，此地址只會保留在 rawData 中。',
      'wecom-universal':
        '企業微信不提供 email 欄位的驗證狀態。管理員或通訊錄同步程序均可更改此地址。停用同步後，此地址只會保留在 rawData 中。',
      oauth2:
        'OAuth 2.0 並無標準方式指出從用戶資料端點映射至 email 的地址是否已通過驗證。停用同步後，此地址只會保留在 rawData 中。',
      saml: 'SAML 並無標準方式指出透過「個人資料映射」（Profile Mapping）映射至 email 的屬性是否已通過驗證。停用同步後，同步的個人資料將不包含此地址。',
    },
  },
  email_sync_warning:
    '已開啟電子郵件同步。Logto 可能會根據電子郵件地址連結帳戶。請確保供應商會驗證電子郵件地址是否屬於用戶本人。',
  parameter_configuration: '參數配置',
  test_connection: '測試',
  save_error_empty_config: '請輸入配置內容',
  send: '發送',
  send_error_invalid_format: '無效輸入',
  edit_config_label: '請在此輸入你的 JSON 配置',
  test_email_sender: '測試你的郵件連接器',
  test_sms_sender: '測試你的短信連接器',
  test_email_placeholder: 'john.doe@example.com',
  test_sms_placeholder: '+86 131 1234 5678',
  test_message_sent: '測試信息已發送',
  test_sender_description:
    'Logto 使用 "Generic" 模板進行測試。如果你的連接器正確配置，你將收到一條消息。',
  options_change_email: '更換郵件連接器',
  options_change_sms: '更換短信連接器',
  connector_deleted: '成功刪除連接器',
  type_email: '郵件連接器',
  type_sms: '短信連接器',
  type_social: '社交連接器',
  in_used_social_deletion_description:
    '你的登錄體驗正在使用這個連接器。刪除後，<name/> 登錄體驗將在登錄體驗設置中被刪除，再次添加需重新配置。',
  in_used_passwordless_deletion_description:
    '你的登錄體驗正在使用 {{name}} 連接器。刪除後，你的登錄體驗將無法正常工作，直到你解決衝突，再次添加需重新配置。',
  deletion_description: '你將刪除此連接器。此操作不可撤銷，再次添加需重新配置。',
  logto_email: {
    total_email_sent: '總發送郵件數：{{value, number}}',
    total_email_sent_tip:
      'Logto 使用 SendGrid 進行安全穩定的內建電子郵件。完全免費使用。<a>了解更多</a>',
    hosted_email_usage: {
      daily: '每日 <value>{{usage, number}}</value> / {{limit, number}}',
      daily_unlimited: '每日 <value>{{usage, number}}</value>',
      monthly: '每月 <value>{{usage, number}}</value> / {{limit, number}}',
      monthly_unlimited: '每月 <value>{{usage, number}}</value>',
      tip: 'Free 和 Development 方案包含每日和每月的內置電郵服務限額。',
      email: '內置電郵服務',
      count_only: '超額暫不收費',
      billing_starts: '從 {{date}} 當天或之後開始的首個帳單週期起，超額電郵將會收費。',
      rate: '超額每千封 {{rate}}',
      overage: '超額費用：{{cost}}',
      banner: {
        low_balance: '電郵配額即將用完。請<wallet>增值</wallet>以便用完後繼續傳送。',
        insufficient_balance: '內置電郵服務已暫停傳送。請<wallet>增值</wallet>以支付超額電郵費用。',
        spend_limit: '內置電郵服務已暫停傳送。請<wallet>查看電郵每日消費上限</wallet>。',
        approaching_both:
          '電郵配額即將用完。請<wallet>增值並提高電郵每日消費上限</wallet>，以便配額用完後繼續傳送。',
        blocked_by_both:
          '內置電郵服務已暫停傳送。請<wallet>增值並提高電郵每日消費上限</wallet>以恢復傳送。',
        approaching:
          '您即將達到 Logto 內置電郵服務的發送上限。<provider>連接您自己的電子郵件服務商</provider>，或<upgrade>升級您的方案</upgrade>以繼續使用 Logto 內置電郵服務。',
        reached:
          '您已達到 Logto 內置電郵服務的發送上限，這可能會中斷登入郵件。<provider>連接您自己的電子郵件服務商</provider>，或<upgrade>升級您的方案</upgrade>以繼續使用 Logto 內置電郵服務。',
      },
    },
    email_template_title: '郵件模板',
    template_description:
      '內建郵件使用默認模板實現無縫交付驗證郵件。無需配置，您可以自定義基本品牌信息。',
    template_description_link_text: '查看模板',
    description_action_text: '查看模板',
    from_email_field: '發件人郵箱',
    sender_name_field: '發件人姓名',
    sender_name_tip: '自定義郵件發件人姓名。如果未填寫，將使用「Verification」作為默認姓名。',
    sender_name_placeholder: '您的發送人姓名',
    company_information_field: '公司信息',
    company_information_description: '在郵件底部顯示您的公司名稱、地址或郵政編碼，以增強真實性。',
    company_information_placeholder: '您公司的基本信息',
    email_logo_field: '郵件標誌',
    email_logo_tip: '在電子郵件頂部顯示您的品牌標誌。使用相同的圖像適配亮模式和暗模式。',
    urls_not_allowed: '不允許使用 URL',
    test_notes: 'Logto 使用 "通用" 模板進行測試。',
  },
  google_one_tap: {
    title: 'Google One Tap',
    description: 'Google One Tap 是一種安全且方便用戶登錄網站的方式。',
    enable_google_one_tap: '啟用 Google One Tap',
    enable_google_one_tap_description:
      '在你的登錄體驗中啟用 Google One Tap：如果用戶的設備上已登錄谷歌帳號，讓用戶快速註冊或登錄。',
    configure_google_one_tap: '配置 Google One Tap',
    auto_select: '如果可能，自動選擇憑據',
    close_on_tap_outside: '如果用戶點擊/點按外部，取消提示',
    itp_support: '在 ITP 瀏覽器上啟用 <a>升級的 One Tap UX</a>',
  },
  sign_in_experience: {
    in_use: '啟用登錄',
    not_in_use: '禁用登錄',
  },
  email_logs: {
    title: '電郵日誌',
    time: '時間',
    recipient: '收件人',
    recipient_placeholder: '按完整收件人地址搜尋',
    template_type: '範本類型',
    status: '狀態',
    status_sent: '已發送',
    status_failed: '發送失敗',
    language_tag: '語言',
    provider_message_id: '服務商訊息 ID',
    previous_page: '上一頁',
    next_page: '下一頁',
  },
};

export default Object.freeze(connector_details);
