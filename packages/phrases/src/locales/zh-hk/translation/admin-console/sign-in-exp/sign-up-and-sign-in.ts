const sign_up_and_sign_in = {
  identifiers_email: '郵件地址',
  identifiers_phone: '手機號碼',
  identifiers_username: '用戶名',
  identifiers_email_or_sms: '郵件地址或手機號碼',
  identifiers_none: '無',
  and: '與',
  or: '或',
  sign_up: {
    title: '註冊',
    sign_up_identifier: '註冊標識',
    identifier_description: '創建新帳戶時，所有選擇的註冊標識都是必需的。',
    sign_up_authentication: '註冊身份認證設置',
    verification_tip: '用戶必須在註冊時通過輸入驗證碼來驗證你配置的電子郵件或手機號碼。',
    authentication_description: '註冊時，你的用戶將要完成以下所有勾選的任務。',
    set_a_password_option: '創建密碼',
    verify_at_sign_up_option: '註冊時驗證身份',
    social_only_creation_description: '（僅對社交註冊用戶適用）',
    collect_user_profile: '收集用戶資料',
    add_profile_fields: '添加個人資料欄位',
    profile_fields_hint: {
      not_in_list: '沒有你想要的欄位？',
      set_up: '立即設置',
      go_to: '其他個人資料欄位。',
    },
  },
  sign_in: {
    title: '登錄',
    sign_in_identifier_and_auth: '登錄標識和身份認證設置',
    description: '用戶可以使用任何可用的選項進行登錄。',
    add_sign_in_method: '添加登錄方式',
    add_sign_up_method: '添加註冊方式',
    password_auth: '密碼',
    verification_code_auth: '驗證碼',
    auth_swap_tip: '交換以下選項的位置即可設定它們在用戶登錄流程中出現的先後。',
    require_auth_factor: '請至少選擇一種認證方式。',
    forgot_password: '忘記密碼',
    forgot_password_description: '用戶可以使用任何可用的驗證方式重置他們的密碼。',
    add_verification_method: '添加驗證方式',
    email_verification_code: '郵件驗證碼',
    phone_verification_code: '電話驗證碼',
  },
  social_sign_in: {
    title: '社交登錄',
    social_sign_in: '社交登錄',
    description: '你已設定特定的標識。用戶在通過社交連接器註冊時可能會被要求提供一個對應的標識。',
    add_social_connector: '添加社交連接器',
    set_up_hint: {
      not_in_list: '沒有你想要的連接器？',
      set_up_more: '立即設置',
      go_to: '其他社交連接器。',
    },
    settings_title: '社交登錄體驗',
    automatic_account_linking: '自動鏈接具有相同標識的帳戶',
    automatic_account_linking_tip:
      '啟用後，如果用戶使用新的社交身份登錄，並且恰好有一個具有相同標識（例如，郵件地址）的現有帳戶，Logto 將自動將該社交身份鏈接到該帳戶。用戶將不會被要求選擇是否鏈接帳戶。',
    required_sign_up_identifiers: '要求用戶提供遺漏的註冊標識',
    required_sign_up_identifiers_tip:
      '啟用後，通過社交提供商登錄的用戶在完成登錄之前必須填寫任何遺漏的註冊標識（例如，郵件）。\n\n若禁用，則用戶即使社交帳戶未同步，也可以在不提供遺漏標識的情況下繼續。',
  },
  passkey_sign_in: {
    title: '通行密鑰登錄',
    passkey_sign_in: '通行密鑰登錄',
    enable_passkey_sign_in_description:
      '啟用用戶通過通行密鑰（WebAuthn）快速安全地訪問應用程式，使用生物識別或安全密鑰等。',
    prompts: '通行密鑰提示',
    show_passkey_button: '在登錄頁面顯示「使用通行密鑰繼續」按鈕',
    show_passkey_button_tip:
      '禁用「使用通行密鑰繼續」按鈕後，登錄流程將優先使用標識，在下一步顯示密碼和通行密鑰選項。',
    allow_autofill: '允許在標識字段中提示和自動填充已註冊的通行密鑰',
  },
  tip: {
    set_a_password: '啟用用戶名註冊，必須設置密碼。',
    verify_at_sign_up:
      '我們目前僅支持經過驗證的郵件地址登錄。如果沒有驗證，你的用戶信息中可能出現大量無效電子郵件地址。',
    password_auth: '因註冊設置裏你啟用了用戶名密碼標識。這個資訊在用戶登錄時，屬於必選項。',
    verification_code_auth:
      '因註冊設置裏你啟用了驗證碼標識，驗證碼屬於用戶必選項。開啟密碼註冊後，你可以選擇關閉驗證碼登錄。',
    email_mfa_enabled: '郵件驗證碼已經啟用為 MFA，因安全起見，無法重複用作主要登錄方式。',
    phone_mfa_enabled: '電話驗證碼已經啟用為 MFA，因安全起見，無法重複用作主要登錄方式。',
    delete_sign_in_method:
      '因註冊設置裏你啟用了{{identifier}}標識。這些資訊在用戶登錄時，屬於必選項。',
    password_disabled_notification:
      '用戶名註冊的“創建密碼”選項已禁用，這可能會阻止用戶登錄。確認以繼續保存。',
  },
  advanced_options: {
    title: '進階選項',
    enable_single_sign_on: '啟用企業單一登錄 (SSO)',
    enable_single_sign_on_description: '啟用用戶使用企業身份進行應用程式的單一登錄。',
    single_sign_on_hint: {
      prefix: '前往',
      link: '“企業 SSO”',
      suffix: '部分設置更多企業連接器。',
    },
    show_last_sign_in_method: '顯示上次登入方式',
    show_last_sign_in_method_description:
      '為每個應用程式記住使用者在此瀏覽器上次使用的登入方式，並在相應選項旁標示。',
    show_sso_branding_before_email_match: '在電郵域名匹配前顯示 SSO 連接器名稱和標誌',
    show_sso_branding_before_email_match_description:
      '開啟後，SSO 連接器名稱和標誌會在電郵域名匹配前包含在公開登入設定中。關閉後，僅在匹配後顯示。',
    enable_user_registration: '啟用用戶註冊',
    enable_user_registration_description:
      '啟用或禁止用戶註冊。禁用後，管理控制臺仍然可以添加用戶，但用戶無法通過登錄界面建立帳戶。',
    unknown_session_redirect_url: '未知 Session 重新導向 URL',
    unknown_session_redirect_url_tip:
      '有時，Logto 可能無法識別用戶在登錄頁面的 Session，比如 Session 過期或用戶書籤或分享錄入連結時。預設顯示"未知 Session" 404 錯誤。為增強用戶體驗，設定一個回退 URL，將用戶重定向回應用程式並重啟身份認證。',
  },
  username_policy: {
    title: '使用者名稱政策',
    description: '自訂使用者名稱要求，包括長度、允許的字元以及是否區分大小寫。',
    manage_button: '管理',
    modal_title: '使用者名稱政策',
    modal_description: '為你的終端使用者自訂使用者名稱要求。',
    length: {
      title: '使用者名稱長度',
      minimum: '最小值',
      maximum: '最大值',
      min_greater_than_max: '最小長度不能大於最大長度。',
    },
    allowed_chars: {
      title: '允許的字元類型',
      uppercase: '大寫字母（A-Z）',
      lowercase: '小寫字母（a-z）',
      numbers: '數字（0-9）',
      underscore: '底線（_）',
      no_valid_leading_char: '不允許僅使用數字。請至少啟用大寫字母、小寫字母或底線其中一項。',
      no_char_selected: '請至少選擇一種字元類型。',
    },
    case_sensitive: {
      title: '區分大小寫的使用者名稱',
      description: '將大寫和小寫字母視為不同。「user123」和「User123」將被視為不同的使用者名稱。',
    },
    case_conflicts: {
      title: '偵測到現有的使用者名稱衝突',
      description:
        '如果關閉區分大小寫，部分使用者名稱將會衝突。請在儲存前解決下方的 {{count}} 個衝突群組。',
      sample_title: '衝突的使用者名稱',
    },
  },
};

export default Object.freeze(sign_up_and_sign_in);
