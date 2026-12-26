const connectors = {
  page_title: '連接器',
  title: '連接器',
  subtitle: '設定連接器，啟用無密碼和社交登入',
  create: '添加社交連接器',
  config_sie_notice: '你已經配置了社交連接器，記得在<a>{{link}}</a>上添加使之生效。',
  config_sie_link_text: '登入體驗',
  tab_email_sms: '郵件與簡訊連接器',
  tab_social: '社交連接器',
  connector_name: '連接器名稱',
  demo_tip: '演示連接器僅用於演示且最多只能發送 100 條消息，不建議在生產環境中部署。',
  social_demo_tip: '演示連接器僅用於演示目的，不建議在生產環境中部署。',
  connector_type: '類型',
  placeholder_title: '社交連接器',
  placeholder_description:
    'Logto 提供了許多廣泛使用的社交登入連接器，同時你還可以使用標準協議建立自己的連接器。',
  save_and_done: '保存並完成',
  sms: {
    setup: '使用 Logto 內建服務或第三方服務供應商傳送簡訊驗證碼。<a>了解更多</a>',
    external_setup: '連接簡訊服務供應商以傳送驗證碼。<a>了解更多</a>',
    charge:
      '這項測試會實際傳送一則簡訊。服務供應商接受傳送請求時，我們就會從你的預付餘額中扣款，即使簡訊最終未能送達。由於測試驗證碼不會被驗證，Twilio Verify 驗證費稍後會退還。',
    rate: '{{country}} · 每則簡訊 {{price}}',
    accepted: '服務供應商已接受請求',
    test_success: '請在手機上查看測試簡訊。',
    test_rejected: '測試簡訊的傳送要求遭到拒絕。請檢查手機號碼或稍後再試。',
    paused: '由於每日限額為 $0，已暫停傳送簡訊。',
    limit: '今日剩餘預算不足以支付這則簡訊的費用。每日支出會在 UTC 00:00 重設。',
    balance: '你的預付餘額不足以支付這則簡訊的費用。',
    disabled: '尚未啟用傳送簡訊至 {{country}} 的功能。',
    unsaved: '請先儲存或放棄對 {{country}} 的變更，再傳送測試簡訊。',
    unsupported: '不支援傳送簡訊至 {{country}}。',
    plan: '使用內建簡訊服務需要 Pro 或 Enterprise 方案。',
    admin: '請聯絡租戶管理員變更此設定。',
    edit_limit: '編輯限額',
    enable: '啟用此國家',
    coverage: '查看支援的國家',
    verification_limits: '驗證碼有效期為 {{duration}}，最多可嘗試 {{attempts}} 次。',
  },
  type: {
    email: '郵件連接器',
    sms: '簡訊連接器',
    social: '社交連接器',
  },
  setup_title: {
    email: '設定郵件連接器',
    sms: '設定簡訊連接器',
    social: '添加社交連接器',
  },
  guide: {
    subtitle: '參考以下步驟完成你的連接器設定',
    general_setting: '通用設定',
    parameter_configuration: '參數配置',
    test_connection: '連接測試',
    name: '社交登入按鈕的名稱',
    name_placeholder: '輸入社交登入按鈕的名稱',
    name_tip: '按鈕上將展示「通過 {{name}} 繼續」。名字不宜過長而導致資訊無法展示完整。',
    connector_logo: '連接器標誌',
    connector_logo_tip: '標誌將顯示在連接器登入按鈕上。',
    target: '身份提供商名稱',
    target_placeholder: '輸入身份提供商的名稱',
    target_tip: '在“身份供應商名稱”字段中輸入唯一的標識符字符串，用於區分社交身份來源。',
    target_tip_standard:
      '在“身份供應商名稱”字段中輸入唯一的標識符字符串，用於區分社交身份來源。注意，在連接器建立成功後，無法再次修改此設定。',
    target_tooltip:
      'Logto 社交連接器的「target」指的是社交身份的「來源」。在 Logto 的設計裡，我們不允許某一平台的連接器中有相同的「target」以避免身份的衝突。在添加連接器時，你需要格外小心，我們「不允許」用戶在建立之後更改「target」的值。<a>了解更多</a>',
    target_conflict:
      '此「身份供應商名稱」值與現有的 <span>name</span> 連接器相同。使用相同的身份供應商名稱會導致不符合預期的登入行為，用戶可能通過兩個不同的連接器訪問同一個帳戶。',
    target_conflict_line2:
      '如果你想替換目前的連接器，並連接相同的身份提供商（IdP），以便先前的用戶可以直接登入而無需重新註冊，請先刪除 <span>name</span> 連接器，再建立一個新的連接器並使用相同的「身份供應商名稱」值。',
    target_conflict_line3: '如果你想連接一個新的身份驗證提供程序，請修改「身份供應商名稱」並繼續。',
    config: '貼上你的 JSON 代碼',
    sync_profile: '開啟用戶資料同步',
    sync_profile_only_at_sign_up: '首次註冊時同步',
    sync_profile_each_sign_in: '每次登入時同步',
    sync_profile_tip: '同步用戶的用戶名、頭像等個人資料資訊',
    skip_mfa: {
      title: '略過 MFA',
      description:
        '使用此連接器時，略過一般 MFA 驗證和綁定。使用者或組織明確設定的 MFA 要求、自適應 MFA 和應用程式要求的 MFA 仍然有效。',
    },
    enable_token_storage: {
      title: '儲存令牌以持續訪問 API',
      description:
        '在 Secret Vault 中儲存訪問和刷新令牌。允許自動 API 調用而無需重複用戶授權。例如：讓你的 AI 代理通過持續授權添加事件到 Google 日曆。<a>了解如何調用第三方 API</a>',
    },
    callback_uri: '重新導向 URI（回呼 URI）',
    callback_uri_description:
      '重新導向 URI 是在社交授權後使用者被重新導向的位置。請將顯示的所有 URI 加入 IdP 的設定中。',
    callback_uri_custom_domain_description:
      '如果你在 Logto 使用多個<a>自訂網域</a>，務必把所有對應的回呼 URI 加到 IdP，確保社群登入在每個網域都能運作。\n\n預設的 Logto 網域 (*.logto.app) 一直有效；只有在你也希望支援該網域下的登入時才需要包含它。',
    acs_url: '斷言消費者服務網址',
  },
  platform: {
    universal: '通用',
    web: '網頁',
    native: '原生',
  },
  add_multi_platform: '支援多平臺，選擇一個平臺繼續',
  drawer_title: '連接器配置指南',
  drawer_subtitle: '參考以下步驟完善或修改你的連接器設定',
  unknown: '未知連接器',
  standard_connectors: '標準連接器',
  create_form: {
    third_party_connectors:
      '集成第三方提供商以快速進行社交登入、社交帳號連接和 API 訪問。<a>了解更多</a>',
    email_connector_upsell: {
      title: 'Logto 內建電子郵件服務',
      description: '零設定郵件寄送，開箱即用即可傳送驗證碼與魔法連結。',
    },
    standard_connectors: '或者你可以通過標準協議來自訂你的社交連接器。',
  },
};

export default Object.freeze(connectors);
