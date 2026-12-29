const security = {
  page_title: 'การรักษาความปลอดภัย',
  title: 'การรักษาความปลอดภัย',
  subtitle: 'กำหนดค่าการป้องกันขั้นสูงต่อการโจมตีที่ซับซ้อน',
  tabs: {
    captcha: 'CAPTCHA',
    password_policy: 'นโยบายรหัสผ่าน',
    blocklist: 'บัญชีดำ',
    general: 'ทั่วไป',
    test_identifiers: 'ตัวระบุสำหรับทดสอบ',
  },
  bot_protection: {
    title: 'การป้องกันบอท',
    description:
      'เปิดใช้งาน CAPTCHA สำหรับการสมัครสมาชิก การเข้าสู่ระบบ และการกู้คืนรหัสผ่าน เพื่อป้องกันภัยคุกคามอัตโนมัติ',
    captcha: {
      title: 'CAPTCHA',
      placeholder: 'เลือกผู้ให้บริการ CAPTCHA และตั้งค่าการใช้งาน',
      add: 'เพิ่ม CAPTCHA',
    },
    settings: 'การตั้งค่า',
    enable_captcha: 'เปิดใช้งาน CAPTCHA',
    enable_captcha_description:
      'เปิดใช้งานการตรวจสอบ CAPTCHA สำหรับขั้นตอนการสมัครสมาชิก การเข้าสู่ระบบ และการกู้คืนรหัสผ่าน',
  },
  create_captcha: {
    setup_captcha: 'ตั้งค่า CAPTCHA',
  },
  captcha_providers: {
    recaptcha_enterprise: {
      name: 'reCAPTCHA Enterprise',
      description:
        'โซลูชั่น CAPTCHA ระดับองค์กรของ Google ที่มีการตรวจจับภัยคุกคามขั้นสูงและวิเคราะห์ข้อมูลความปลอดภัยอย่างละเอียด เพื่อปกป้องเว็บไซต์ของคุณจากกิจกรรมทุจริต',
    },
    turnstile: {
      name: 'Cloudflare Turnstile',
      description:
        'ทางเลือก CAPTCHA อัจฉริยะจาก Cloudflare ที่ป้องกันบอทโดยไม่ก่อให้เกิดอุปสรรคต่อผู้ใช้และไม่มีปริศนาภาพ',
    },
    cap: {
      name: 'Cap',
      description:
        'CAPTCHA แบบโอเพนซอร์สที่โฮสต์เองโดยใช้ proof-of-work ไม่มีปริศนาภาพหรือบริการภายนอก เหมาะสำหรับภูมิภาคที่ไม่สามารถเข้าถึงบริการ CAPTCHA อื่นได้',
    },
    geetest: {
      name: 'GeeTest',
      description:
        'CAPTCHA แบบปรับตัวของ GeeTest พร้อมความท้าทายที่แปลเป็นภาษาท้องถิ่นและประสิทธิภาพที่เสถียรในจีนแผ่นดินใหญ่',
    },
    friendly_captcha: {
      name: 'Friendly Captcha',
      description:
        'CAPTCHA แบบ proof-of-work ที่เน้นความเป็นส่วนตัวและสอดคล้องกับ GDPR โดยไม่มีปริศนาภาพ',
    },
    fcaptcha: {
      name: 'FCaptcha',
      description: 'CAPTCHA ที่โฮสต์เองและตรวจจับบอตในเบื้องหลังโดยไม่รบกวนผู้ใช้',
    },
  },
  captcha_details: {
    back_to_security: 'กลับไปที่การรักษาความปลอดภัย',
    page_title: 'รายละเอียด CAPTCHA',
    check_readme: 'ตรวจสอบ README',
    options_change_captcha: 'เปลี่ยนผู้ให้บริการ CAPTCHA',
    connection: 'การเชื่อมต่อ',
    description: 'กำหนดค่าการเชื่อมต่อ CAPTCHA ของคุณ',
    site_key: 'Site key',
    secret_key: 'Secret key',
    project_id: 'Project ID',
    domain: 'Domain (optional)',
    domain_placeholder: 'www.google.com (default) or recaptcha.net',
    recaptcha_key_id: 'reCAPTCHA key ID',
    recaptcha_api_key: 'API key ของโปรเจกต์',
    cap_endpoint: 'เอนด์พอยต์ของ Cap',
    cap_endpoint_placeholder: 'https://cap.example.com',
    cap_endpoint_http_notice:
      'ปลายทางนี้ใช้ HTTP ซึ่งเหมาะสำหรับการพัฒนาในเครื่องเท่านั้น เบราว์เซอร์จะบล็อกคำขอ HTTP จากหน้าลงชื่อเข้าใช้ที่เป็น HTTPS และคีย์ลับจะถูกส่งโดยไม่เข้ารหัส โปรดใช้ HTTPS ในการใช้งานจริง',
    geetest_captcha_id: 'รหัส CAPTCHA',
    geetest_captcha_key: 'คีย์ CAPTCHA',
    friendly_captcha_api_key: 'API key',
    friendly_captcha_api_endpoint: 'API endpoint',
    friendly_captcha_api_endpoint_global: 'ทั่วโลก',
    friendly_captcha_api_endpoint_eu: 'สหภาพยุโรป',
    fcaptcha_endpoint: 'เอนด์พอยต์ของ FCaptcha',
    fcaptcha_endpoint_placeholder: 'https://fcaptcha.example.com',
    fcaptcha_endpoint_error:
      'ป้อน URL ฐานแบบ HTTP หรือ HTTPS โดยไม่มีข้อมูลรับรอง พารามิเตอร์การค้นหา ส่วนระบุย่อย หรืออักขระตัวแทน',
    deletion_description: 'คุณแน่ใจหรือไม่ว่าต้องการลบผู้ให้บริการ CAPTCHA นี้?',
    captcha_deleted: 'ลบผู้ให้บริการ CAPTCHA เรียบร้อยแล้ว',
    setup_captcha: 'ตั้งค่า CAPTCHA',
    mode: 'โหมดการตรวจสอบ',
    mode_invisible: 'มองไม่เห็น',
    mode_checkbox: 'ช่องทำเครื่องหมาย',
    mode_notice:
      'โหมดการตรวจสอบถูกกำหนดในการตั้งค่าคีย์ reCAPTCHA ใน Google Cloud Console การเปลี่ยนโหมดที่นี่ต้องใช้ประเภทคีย์ที่ตรงกัน',
    score_threshold: 'คะแนนขั้นต่ำ',
    score_threshold_description:
      'คะแนนที่ต่ำกว่าเกณฑ์จะถูกปฏิเสธ 0.0 อนุญาตทั้งหมด 1.0 อนุญาตเฉพาะคะแนนเต็ม ค่าเริ่มต้นคือ 0.5',
    score_threshold_error: 'คะแนนขั้นต่ำต้องอยู่ระหว่าง 0 ถึง 1',
  },
  password_policy: {
    password_requirements: 'ข้อกำหนดรหัสผ่าน',
    password_requirements_description:
      'เพิ่มความแข็งแกร่งของรหัสผ่านเพื่อป้องกันการโจมตีด้วยข้อมูลประจำตัวหรือรหัสผ่านที่อ่อนแอ',
    minimum_length: 'ความยาวขั้นต่ำ',
    minimum_length_description: 'NIST แนะนำให้ใช้ <a>อย่างน้อย 8 ตัวอักษร</a> สำหรับผลิตภัณฑ์เว็บ',
    minimum_length_error: 'ความยาวขั้นต่ำต้องอยู่ระหว่าง {{min}} ถึง {{max}} (รวมทั้งสองค่านี้)',
    minimum_required_char_types: 'ประเภทอักขระขั้นต่ำที่ต้องมี',
    minimum_required_char_types_description:
      'ประเภทอักขระ: ตัวพิมพ์ใหญ่ (A-Z), ตัวพิมพ์เล็ก (a-z), ตัวเลข (0-9) และสัญลักษณ์พิเศษ ({{symbols}})',
    password_rejection: 'การปฏิเสธรหัสผ่าน',
    compromised_passwords: 'ปฏิเสธรหัสผ่านที่ถูกละเมิด',
    breached_passwords: 'รหัสผ่านที่รั่วไหล',
    breached_passwords_description: 'ปฏิเสธรหัสผ่านที่พบในฐานข้อมูลรหัสผ่านที่รั่วไหล',
    restricted_phrases: 'จำกัดวลีที่มีความปลอดภัยต่ำ',
    restricted_phrases_tooltip:
      'รหัสผ่านของคุณไม่ควรมีวลีเหล่านี้ ยกเว้นคุณจะเพิ่มอักขระอีก 3 ตัวหรือมากกว่าเพิ่มเข้าไป',
    repetitive_or_sequential_characters: 'อักขระซ้ำหรือเรียงต่อกัน',
    repetitive_or_sequential_characters_description: 'เช่น "AAAA", "1234" และ "abcd"',
    user_information: 'ข้อมูลผู้ใช้',
    user_information_description: 'เช่น อีเมล เบอร์โทรศัพท์ ชื่อผู้ใช้ ฯลฯ',
    custom_words: 'คำกำหนดเอง',
    custom_words_description:
      'กำหนดคำที่เฉพาะเจาะจงกับบริบท ไม่สนใจตัวพิมพ์ใหญ่หรือเล็ก ใส่หนึ่งรายการต่อบรรทัด',
    custom_words_placeholder: 'ชื่อบริการของคุณ ชื่อบริษัท ฯลฯ',
    password_expiration: 'การหมดอายุของรหัสผ่าน',
    password_expiration_description:
      'กำหนดให้ผู้ใช้รีเซ็ตรหัสผ่านหลังจากครบกำหนดจำนวนวันที่ระบุ ผู้ใช้ที่ลงชื่อเข้าใช้ผ่าน SSO หรือพาสคีย์จะไม่ได้รับผลกระทบ',
    enable_password_expiration: 'เปิดใช้งานการหมดอายุของรหัสผ่าน',
    enable_password_expiration_description:
      'กำหนดให้ผู้ใช้รีเซ็ตรหัสผ่านเป็นระยะ ผู้ใช้ที่มีอยู่ซึ่งไม่มีการบันทึกวันที่เปลี่ยนรหัสผ่านจะถูกประเมินตั้งแต่วันที่เปิดใช้งานนโยบายนี้',
    enable_password_expiration_tip:
      'คุณสามารถเปิดใช้งานการหมดอายุของรหัสผ่านได้หลังจากตั้งค่าวิธีลืมรหัสผ่านอย่างน้อยหนึ่งวิธีพร้อมคอนเน็กเตอร์ที่ใช้งานได้ในประสบการณ์การลงชื่อเข้าใช้แล้วเท่านั้น',
    expiration_period: 'ระยะเวลาที่รหัสผ่านใช้งานได้ (วัน)',
    expiration_period_description: 'จำนวนวันที่รหัสผ่านจะยังคงใช้งานได้ก่อนที่จะหมดอายุ',
    expiration_period_error: 'ระยะเวลาที่รหัสผ่านใช้งานได้ต้องอยู่ระหว่าง {{min}} ถึง {{max}} วัน',
    password_expiration_recovery_reminder:
      'ผู้ใช้บางรายอาจไม่มีที่อยู่อีเมลหรือหมายเลขโทรศัพท์สำหรับรับรหัสกู้คืนรหัสผ่าน จึงไม่สามารถรีเซ็ตรหัสผ่านที่หมดอายุได้ กำหนดให้ต้องระบุที่อยู่อีเมลหรือหมายเลขโทรศัพท์เมื่อสมัครใช้งาน เพื่อให้แน่ใจว่าผู้ใช้ทุกคนสามารถกู้คืนรหัสผ่านได้',
  },
  verification_code_policy: {
    card_title: 'รหัสยืนยัน',
    card_description:
      'กำหนดระยะเวลาหมดอายุและจำนวนครั้งสูงสุดที่ลองใหม่ได้สำหรับรหัสยืนยันที่ใช้ในขั้นตอนลงชื่อเข้าใช้ สมัครใช้งาน และรีเซ็ตรหัสผ่าน',
    managed_sms_notice:
      'รหัสทาง SMS เป็นไปตามขีดจำกัดของคอนเนคเตอร์ SMS คือใช้ได้ {{duration}} และลองได้สูงสุด {{attempts}} ครั้ง การตั้งค่านี้ใช้กับรหัสทางอีเมลเท่านั้น',
    enable: {
      title: 'ปรับแต่งการตั้งค่ารหัสยืนยัน',
      description: 'อนุญาตให้ปรับแต่งระยะเวลาหมดอายุของรหัสยืนยันและจำนวนครั้งสูงสุดที่ลองใหม่ได้',
    },
    expiration_duration: {
      title: 'ระยะเวลาหมดอายุ (วินาที)',
      description: 'ระยะเวลาเป็นวินาทีที่รหัสยืนยันยังคงใช้งานได้หลังจากส่งแล้ว',
      error_message: 'ระยะเวลาหมดอายุต้องอยู่ระหว่าง 60 ถึง 3600 วินาที',
    },
    max_retry_attempts: {
      title: 'จำนวนครั้งสูงสุดที่ลองใหม่ได้',
      description: 'จำนวนครั้งสูงสุดที่อนุญาตให้ยืนยันไม่สำเร็จก่อนที่รหัสจะถูกทำให้ใช้ไม่ได้',
      error_message: 'จำนวนครั้งสูงสุดที่ลองใหม่ได้ต้องอยู่ระหว่าง 1 ถึง 100',
    },
  },

  test_identifiers: {
    description:
      'กำหนดรหัสยืนยันแบบคงที่ให้กับที่อยู่อีเมลและหมายเลขโทรศัพท์ที่ระบุ เช่น สำหรับผู้ตรวจสอบของแอปสโตร์และการทดสอบอัตโนมัติ Logto จะไม่ส่งข้อความไปยังผู้รับเหล่านี้ และไม่สามารถใช้รหัสคงที่กับ MFA ได้',
    warning:
      'ทุกคนที่ทราบรหัสสามารถลงชื่อเข้าใช้บัญชีที่ตรงกันได้ เพิ่มเฉพาะตัวระบุของบัญชีที่สร้างขึ้นเพื่อการทดสอบ และลบออกเมื่อไม่จำเป็นต้องใช้แล้ว',
    identifier: 'ที่อยู่อีเมลหรือหมายเลขโทรศัพท์พร้อมรหัสประเทศ',
    code: 'รหัส 6 หลัก',
    expires_at: 'วันหมดอายุ (ไม่บังคับ)',
    add: 'เพิ่มตัวระบุสำหรับทดสอบ',
    identifier_error: 'โปรดป้อนที่อยู่อีเมลหรือหมายเลขโทรศัพท์ที่ถูกต้อง',
    duplicate_error: 'เพิ่มตัวระบุนี้แล้ว',
    code_error: 'รหัสต้องเป็นตัวเลข 6 หลัก',
  },
  sentinel_policy: {
    card_title: 'ล็อกเอาต์ตามตัวระบุ',
    card_description:
      'ระบบล็อกเอาต์ใช้ได้กับผู้ใช้ทุกคนโดยตั้งค่าเริ่มต้น แต่คุณสามารถกำหนดเองได้เพื่อควบคุมมากขึ้น\n\nล็อกตัวระบุชั่วคราวหลังจากป้อนข้อมูลรับรองผิดหลายครั้ง (เช่น รหัสผ่านหรือรหัสยืนยันผิดติดต่อกัน) เพื่อป้องกันการเข้าถึงด้วยวิธี brute force',
    enable_sentinel_policy: {
      title: 'กำหนดประสบการณ์ล็อกเอาต์เอง',
      description:
        'กำหนดจำนวนครั้งสูงสุดที่พยายามเข้าสู่ระบบผิดก่อนถูกล็อก ระยะเวลาการล็อก และปลดล็อกทันทีได้เอง',
    },
    max_attempts: {
      title: 'จำนวนครั้งสูงสุดที่ผิดพลาด',
      description: 'ล็อกตัวระบุชั่วคราวเมื่อถึงจำนวนครั้งสูงสุดที่เข้าสู่ระบบผิดภายใน 1 ชั่วโมง',
      error_message: 'จำนวนครั้งต้องมากกว่า 0',
    },
    lockout_duration: {
      title: 'ระยะเวลาล็อกเอาต์ (นาที)',
      description: 'บล็อกการเข้าสู่ระบบช่วงเวลาหนึ่ง หลังจากเกินจำนวนครั้งที่เข้าสู่ระบบผิดกำหนด',
      error_message: 'ระยะเวลาล็อกเอาต์ต้องไม่น้อยกว่า 1 นาที',
    },
    manual_unlock: {
      title: 'ปลดล็อกด้วยตนเอง',
      description: 'ปลดล็อกผู้ใช้ทันทีโดยยืนยันตัวตนและป้อนตัวระบุหรือ ID ผู้ใช้ของพวกเขา',
      unblock_by_identifiers: 'ปลดล็อกด้วยตัวระบุหรือ ID ผู้ใช้',
      modal_description_1:
        'ตัวระบุหรือ ID ผู้ใช้ถูกล็อกชั่วคราวเนื่องจากพยายามเข้าสู่ระบบ/สมัครใช้บริการหรือยืนยันความปลอดภัยผิดหลายครั้ง เพื่อความปลอดภัย ระบบจะคืนสิทธิ์เข้าถึงโดยอัตโนมัติหลังหมดระยะเวลาล็อก',
      modal_description_2:
        ' ปลดล็อกด้วยตนเองต่อเมื่อคุณได้ยืนยันตัวตนของผู้ใช้และแน่ใจว่าไม่มีการพยายามเข้าถึงโดยไม่ได้รับอนุญาต',
      placeholder: 'ป้อนตัวระบุหรือ ID ผู้ใช้ (อีเมล / เบอร์โทรศัพท์ / ชื่อผู้ใช้ / ID ผู้ใช้)',
      confirm_button_text: 'ปลดล็อกตอนนี้',
      success_toast: 'ปลดล็อกสำเร็จ',
      duplicate_identifier_error: 'เพิ่มตัวระบุหรือ ID ผู้ใช้แล้ว',
      empty_identifier_error: 'โปรดป้อนอย่างน้อยหนึ่งตัวระบุหรือ ID ผู้ใช้',
    },
  },
  blocklist: {
    card_title: 'บัญชีดำอีเมล',
    card_description: 'ควบคุมผู้ใช้ของคุณโดยบล็อกอีเมลที่มีความเสี่ยงสูงหรือไม่ต้องการ',
    custom_email_allowlist: {
      title: 'อนุญาตที่อยู่อีเมลแบบกำหนดเอง',
      description:
        'เพิ่มกฎเพื่ออนุญาตเฉพาะโดเมนอีเมล ที่อยู่อีเมล หรือรูปแบบไวลด์การ์ดที่กำหนดสำหรับการสมัครใหม่และอีเมลที่เชื่อมโยงใหม่ ตัวอย่าง: bar@example.com, @example.com, foo*@example.com, *@example.com ระบบจะถือว่าโดเมน gmail.com และ googlemail.com เทียบเท่ากันและไม่สนใจจุดในส่วน local ดังนั้น foo.bar@gmail.com จึงตรงกับ foobar@googlemail.com',
      placeholder: 'ป้อนที่อยู่อีเมล โดเมน หรือรูปแบบไวลด์การ์ด',
      duplicate_error: 'เพิ่มที่อยู่อีเมล โดเมน หรือรูปแบบอีเมลแบบไวลด์การ์ดนี้แล้ว',
      invalid_format_error:
        'ต้องเป็นที่อยู่อีเมลที่ถูกต้อง (bar@example.com), โดเมน (@example.com) หรือรูปแบบอีเมลแบบไวลด์การ์ด (foo*@example.com, *@example.com)',
      warnings: {
        identical_entries:
          'บางรายการใน allowlist มีอยู่ในกฎการบล็อกด้วย อีเมลที่ตรงกันอาจยังถูกบล็อก',
        blocked_exact_email:
          'อีเมลแบบตรงตัวบางรายการใน allowlist ตรงกับกฎการบล็อก อีเมลที่ตรงกันอาจยังถูกบล็อก',
        blocked_subaddressing:
          'บางรายการใน allowlist มีเครื่องหมายบวก (+) แต่การใช้ที่อยู่อีเมลย่อยถูกบล็อก',
        effectively_unusable:
          'จากการตรวจสอบเหล่านี้ allowlist ปัจจุบันอาจไม่อนุญาตให้อีเมลใหม่ใดผ่านได้',
      },
    },
    disposable_email: {
      title: 'บล็อกอีเมลชั่วคราว (disposable email)',
      description:
        'เปิดใช้งานเพื่อปฏิเสธการลงทะเบียนด้วยอีเมลชั่วคราวหรืออีเมลขยะ เพื่อป้องกันสแปมและยกระดับคุณภาพผู้ใช้',
    },
    email_subaddressing: {
      title: 'บล็อกอีเมลซับแอดเดรส',
      description:
        'เปิดใช้งานเพื่อปฏิเสธการลงทะเบียนที่ใช้อีเมลพร้อมเครื่องหมายบวก (+) และอักขระเพิ่มเติม (เช่น user+alias@foo.com)',
    },
    custom_email_address: {
      title: 'บล็อกอีเมลกำหนดเอง',
      description:
        'เพิ่มกฎเพื่อบล็อกโดเมนอีเมล ที่อยู่อีเมล หรือรูปแบบไวลด์การ์ดที่กำหนดไม่ให้ลงทะเบียนหรือลิงก์ผ่าน UI ตัวอย่าง: bar@example.com, @example.com, foo*@example.com, *@example.com ระบบจะถือว่าโดเมน gmail.com และ googlemail.com เทียบเท่ากันและไม่สนใจจุดในส่วน local ดังนั้น foo.bar@gmail.com จึงตรงกับ foobar@googlemail.com',
      placeholder: 'ป้อนที่อยู่อีเมล โดเมน หรือรูปแบบไวลด์การ์ด',
      duplicate_error: 'เพิ่มอีเมล โดเมน หรือรูปแบบที่อยู่อีเมลที่ใช้ไวลด์การ์ดนี้แล้ว',
      invalid_format_error:
        'ต้องเป็นอีเมลที่ถูกต้อง (bar@example.com), โดเมน (@example.com) หรือรูปแบบที่อยู่อีเมลที่ใช้ไวลด์การ์ด (foo*@example.com, *@example.com)',
    },
  },
};

export default Object.freeze(security);
