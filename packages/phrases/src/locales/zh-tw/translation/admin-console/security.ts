const security = {
  page_title: '安全',
  title: '安全',
  subtitle: '配置進階保護以抵禦複雜攻擊。',
  tabs: {
    captcha: 'CAPTCHA',
    password_policy: '密碼政策',
    blocklist: '封鎖名單',
    general: '一般',
    test_identifiers: '測試識別符',
  },
  bot_protection: {
    title: '機器人保護',
    description: '為註冊、登入和密碼重設啟用 CAPTCHA 以阻擋自動化威脅。',
    captcha: {
      title: 'CAPTCHA',
      placeholder: '選擇一個 CAPTCHA 提供商並設定整合。',
      add: '新增 CAPTCHA',
    },
    settings: '設定',
    enable_captcha: '啟用 CAPTCHA',
    enable_captcha_description: '啟用註冊、登入和密碼恢復流程的 CAPTCHA 驗證。',
  },
  create_captcha: {
    setup_captcha: '設定 CAPTCHA',
  },
  captcha_providers: {
    recaptcha_enterprise: {
      name: 'reCAPTCHA Enterprise',
      description:
        'Google 的企業級 CAPTCHA 解決方案，提供進階威脅偵測和詳細的安全分析，以保護你的網站免受詐騙活動的侵害。',
    },
    turnstile: {
      name: 'Cloudflare Turnstile',
      description:
        'Cloudflare 的智慧型 CAPTCHA 替代方案，提供非侵入性的機器人保護，同時確保不需要視覺拼圖的無縫使用者體驗。',
    },
    cap: {
      name: 'Cap',
      description:
        '開源、可自行託管的工作量證明 CAPTCHA，不需要視覺拼圖或第三方服務，適合無法存取其他 CAPTCHA 服務的地區。',
    },
    geetest: {
      name: 'GeeTest',
      description: '極驗自適應 CAPTCHA，提供在地化驗證體驗，在中國大陸存取穩定。',
    },
    friendly_captcha: {
      name: 'Friendly Captcha',
      description: '注重隱私且符合 GDPR 的工作量證明 CAPTCHA，不需要視覺拼圖。',
    },
    fcaptcha: {
      name: 'FCaptcha',
      description: '自行託管的隱形 CAPTCHA，在背景偵測機器人，不會中斷使用者操作。',
    },
  },
  captcha_details: {
    back_to_security: '返回安全',
    page_title: 'CAPTCHA 詳情',
    check_readme: '查看 README',
    options_change_captcha: '變更 CAPTCHA 提供商',
    connection: '連線',
    description: '設定你的 captcha 連線。',
    site_key: '站台金鑰',
    secret_key: '秘密金鑰',
    project_id: '專案 ID',
    domain: '網域（可選）',
    domain_placeholder: 'www.google.com（預設）或 recaptcha.net',
    recaptcha_key_id: 'reCAPTCHA 金鑰 ID',
    recaptcha_api_key: '專案的 API 金鑰',
    cap_endpoint: 'Cap 端點',
    cap_endpoint_placeholder: 'https://cap.example.com',
    cap_endpoint_http_notice:
      '此端點使用 HTTP，僅適用於本機開發。瀏覽器會封鎖 HTTPS 登入頁發出的 HTTP 請求，且密鑰將以明文傳輸。正式環境請使用 HTTPS。',
    geetest_captcha_id: '驗證 ID',
    geetest_captcha_key: '驗證金鑰',
    friendly_captcha_api_key: 'API 金鑰',
    friendly_captcha_api_endpoint: 'API 端點',
    friendly_captcha_api_endpoint_global: '全球',
    friendly_captcha_api_endpoint_eu: '歐盟',
    fcaptcha_endpoint: 'FCaptcha 端點',
    fcaptcha_endpoint_placeholder: 'https://fcaptcha.example.com',
    fcaptcha_endpoint_error:
      '請輸入 HTTP 或 HTTPS 基底 URL，不得包含認證資訊、查詢參數、片段或萬用字元。',
    deletion_description: '你確定要刪除此 CAPTCHA 提供商嗎？',
    captcha_deleted: 'CAPTCHA 提供商刪除成功',
    setup_captcha: '設定 CAPTCHA',
    mode: '驗證模式',
    mode_invisible: '無感驗證',
    mode_checkbox: '複選框驗證',
    mode_notice:
      '驗證模式在 Google Cloud Console 的 reCAPTCHA 金鑰設定中定義。更改此處的模式需要匹配的金鑰類型。',
    score_threshold: '分數門檻',
    score_threshold_description:
      '低於門檻的分數會被拒絕。0.0 允許所有分數，1.0 只允許滿分。預設值為 0.5。',
    score_threshold_error: '分數門檻必須介於 0 到 1 之間。',
  },
  password_policy: {
    password_requirements: '密碼需求',
    password_requirements_description: '加強密碼需求以防範憑證填充及弱密碼攻擊。',
    minimum_length: '最小長度',
    minimum_length_description:
      '美國國家標準與技術研究所 (NIST) 建議網路產品需至少使用 <a>8 個字元</a>。',
    minimum_length_error: '最小長度必須介於 {{min}} 到 {{max}}（包括）之間。',
    minimum_required_char_types: '最低需要的字元類型',
    minimum_required_char_types_description:
      '字元類型：大寫字母（A-Z）、小寫字母（a-z）、數字（0-9）和特殊符號（{{symbols}}）。',
    password_rejection: '拒絕密碼',
    compromised_passwords: '拒絕已破解的密碼',
    breached_passwords: '遭破解的密碼',
    breached_passwords_description: '拒絕之前在密碼洩漏資料庫中找到的密碼。',
    restricted_phrases: '限制低安全性片語',
    restricted_phrases_tooltip: '除非你結合 3 個或更多的額外字元，否則密碼應避免使用這些片語。',
    repetitive_or_sequential_characters: '重複或連續字元',
    repetitive_or_sequential_characters_description: '例如：“AAAA”，“1234”，和“abcd”。',
    user_information: '用戶資訊',
    user_information_description: '例如，電子郵件地址，電話號碼，用戶名等。',
    custom_words: '自訂字詞',
    custom_words_description: '個性化上下文相關的字詞，不區分大小寫，每行一個。',
    custom_words_placeholder: '你的服務名稱，公司名稱等。',
    password_expiration: '密碼過期',
    password_expiration_description:
      '要求用戶在設定的天數後重置密碼。通過 SSO 或通行金鑰登入的用戶不受影響。',
    enable_password_expiration: '啟用密碼過期',
    enable_password_expiration_description:
      '要求用戶定期重置密碼。對於沒有記錄密碼更改日期的現有用戶，將從此政策啟用之日起進行評估。',
    enable_password_expiration_tip:
      '只有在登入體驗中配置至少一種帶有有效連接器的忘記密碼方式後，才能啟用密碼過期。',
    expiration_period: '密碼有效期限（天）',
    expiration_period_description: '密碼在過期前保持有效的天數。密碼有效期限必須至少為 1 天。',
    expiration_period_error: '密碼有效期限必須在 {{min}} 至 {{max}} 天之間。',
    password_expiration_recovery_reminder:
      '部分使用者可能沒有電子郵件地址或電話號碼來接收密碼復原驗證碼，因此無法重設已過期的密碼。請在註冊時要求提供電子郵件地址或電話號碼，以確保每位使用者都能復原其密碼。',
  },
  verification_code_policy: {
    card_title: '驗證碼',
    card_description: '設定登入、註冊和密碼重設流程中驗證碼的過期時長與最大重試次數。',
    managed_sms_notice:
      '簡訊驗證碼的限制由簡訊連接器設定：有效期 {{duration}}，最多嘗試 {{attempts}} 次。以下設定僅適用於郵件驗證碼。',
    enable: {
      title: '自訂驗證碼設定',
      description: '允許自訂驗證碼的過期時長與最大重試次數。',
    },
    expiration_duration: {
      title: '過期時長（秒）',
      description: '驗證碼傳送後保持有效的時長（秒）。',
      error_message: '過期時長必須介於 60 到 3600 秒之間。',
    },
    max_retry_attempts: {
      title: '最大重試次數',
      description: '驗證碼失效前允許的最大驗證失敗次數。',
      error_message: '最大重試次數必須介於 1 到 100 之間。',
    },
  },

  test_identifiers: {
    description:
      '為特定的電子郵件地址和電話號碼設定固定驗證碼，例如供應用程式商店審查人員和自動化測試使用。Logto 不會向其傳送訊息。固定驗證碼不能用於 MFA。',
    warning:
      '任何知道驗證碼的人都可以登入對應的帳戶。請僅新增為測試而建立的帳戶的識別符，並在不再需要時將其移除。',
    identifier: '電子郵件地址或含國碼的電話號碼',
    code: '6 位數驗證碼',
    expires_at: '到期日（選填）',
    add: '新增測試識別符',
    identifier_error: '請輸入有效的電子郵件地址或電話號碼。',
    duplicate_error: '此識別符已新增。',
    code_error: '驗證碼必須為 6 位數字。',
  },
  sentinel_policy: {
    card_title: '識別符鎖定',
    card_description:
      '鎖定對所有用戶都可用並帶有預設設定，但你可以自訂以獲得更多控制。\n\n在多次認證失敗（例如，連續密碼或驗證碼錯誤）後暫時鎖定識別符，以防止暴力破解。',
    enable_sentinel_policy: {
      title: '自訂鎖定體驗',
      description: '允許自訂在鎖定之前的最大失敗登入嘗試次數、鎖定持續時間和立即手動解鎖。',
    },
    max_attempts: {
      title: '最大失敗嘗試次數',
      description: '在一小時內達到最大失敗登入嘗試次數後，暫時鎖定識別符。',
      error_message: '最大失敗嘗試次數必須大於 0。',
    },
    lockout_duration: {
      title: '鎖定持續時間（分鐘）',
      description: '在超過最大失敗嘗試次數限制後，封鎖登入一段時間。',
      error_message: '鎖定持續時間必須至少 1 分鐘。',
    },
    manual_unlock: {
      title: '手動解鎖',
      description: '透過確認用戶身份並輸入其識別符或用戶 ID 立即解鎖用戶。',
      unblock_by_identifiers: '按識別符或用戶 ID 解鎖',
      modal_description_1:
        '由於多次嘗試登入/註冊或安全驗證失敗，一個識別符或用戶 ID 被暫時鎖定。為了保護安全，訪問將在鎖定持續時間後自動恢復。',
      modal_description_2: ' 只有在你確認用戶身份並確保沒有未經授權的訪問嘗試後，才手動解鎖。',
      placeholder: '輸入識別符或用戶 ID（電子郵件地址 / 電話號碼 / 用戶名 / 用戶 ID）',
      confirm_button_text: '立即解鎖',
      success_toast: '解鎖成功',
      duplicate_identifier_error: '識別符或用戶 ID 已新增',
      empty_identifier_error: '請輸入至少一個識別符或用戶 ID',
    },
  },
  blocklist: {
    card_title: '電子郵件封鎖名單',
    card_description: '通過封鎖高風險或不需要的電子郵件地址來控管你的用戶群。',
    custom_email_allowlist: {
      title: '允許自訂電子郵件地址',
      description:
        '新增規則，僅允許特定的電子郵件網域、電子郵件地址或萬用字元模式用於新註冊和新連結的電子郵件。例如：bar@example.com、@example.com、foo*@example.com、*@example.com。gmail.com 和 googlemail.com 網域會被視為等同，且本地部分中的點號會被忽略，因此 foo.bar@gmail.com 與 foobar@googlemail.com 相符。',
      placeholder: '輸入電子郵件地址、網域或萬用字元模式',
      duplicate_error: '電子郵件地址、網域或萬用字元電子郵件地址模式已新增',
      invalid_format_error:
        '必須是有效的電子郵件地址（bar@example.com）、網域（@example.com）或萬用字元電子郵件地址模式（foo*@example.com，*@example.com）',
      warnings: {
        identical_entries: '部分允許清單項目也存在於阻擋規則中。相符的電子郵件仍可能被阻擋。',
        blocked_exact_email: '部分精確電子郵件允許項目符合阻擋規則。相符的電子郵件仍可能被阻擋。',
        blocked_subaddressing: '部分允許清單項目包含加號（+），但電子郵件子位址已被阻擋。',
        effectively_unusable: '根據這些檢查，目前允許清單可能無法讓任何新的電子郵件通過。',
      },
    },
    disposable_email: {
      title: '封鎖一次性電子郵件地址',
      description:
        '啟用以拒絕使用一次性或臨時電子郵件地址的註冊嘗試，這樣可以防止垃圾郵件並提高用戶質量。',
    },
    email_subaddressing: {
      title: '封鎖電子郵件子地址',
      description:
        '啟用以拒絕任何使用加號 (+) 和額外字元（例如，user+alias@foo.com）的電子郵件子地址進行註冊嘗試。',
    },
    custom_email_address: {
      title: '封鎖自訂電子郵件地址',
      description:
        '新增規則，封鎖特定的電子郵件網域、電子郵件地址或萬用字元模式透過 UI 註冊或連結。例如：bar@example.com、@example.com、foo*@example.com、*@example.com。gmail.com 和 googlemail.com 網域會被視為等同，且本地部分中的點號會被忽略，因此 foo.bar@gmail.com 與 foobar@googlemail.com 相符。',
      placeholder: '輸入電子郵件地址、網域或萬用字元模式',
      duplicate_error: '電子郵件地址、域或萬用字元電子郵件地址模式已新增',
      invalid_format_error:
        '必須是有效的電子郵件地址（bar@example.com）、域（@example.com）或萬用字元電子郵件地址模式（foo*@example.com, *@example.com）',
    },
  },
};

export default Object.freeze(security);
