/* eslint-disable max-lines -- Locale catalog mirrors the complete Account Center phrase schema. */
const account_center = {
  home: {
    title: 'ไม่พบหน้าเว็บ',
    description: 'ไม่สามารถใช้หน้านี้ได้',
  },
  page: {
    title: 'บัญชี',
    security_title: 'ความปลอดภัย',
    security_description: 'เปลี่ยนการตั้งค่าบัญชีของคุณที่นี่เพื่อให้บัญชีของคุณปลอดภัย',
    profile_title: 'ข้อมูลส่วนบุคคล',
    profile_description: 'เปลี่ยนข้อมูลส่วนบุคคลของคุณที่นี่',
    sidebar_personal_info: 'ข้อมูลส่วนบุคคล',
    sidebar_security: 'ความปลอดภัย',
    sidebar_sessions: 'เซสชัน',
    support: 'ฝ่ายช่วยเหลือ',
    user_menu: 'เมนูผู้ใช้',
    sign_out: 'ออกจากระบบ',
  },
  verification: {
    error_send_failed: 'ส่งรหัสยืนยันไม่สำเร็จ โปรดลองอีกครั้งในภายหลัง',
    error_invalid_code: 'รหัสยืนยันไม่ถูกต้องหรือหมดอายุแล้ว',
    error_verify_failed: 'ยืนยันไม่สำเร็จ กรุณากรอกรหัสอีกครั้ง',
    step_up_not_completed: 'การยืนยันตัวตนไม่เสร็จสมบูรณ์ ไม่มีการเปลี่ยนแปลงใดๆ กับบัญชีของคุณ',
  },
  email: {
    title: 'เชื่อมต่ออีเมล',
    description: 'เชื่อมต่ออีเมลของคุณเพื่อเข้าสู่ระบบหรือช่วยในการกู้คืนบัญชี',
    verification_title: 'ป้อนรหัสยืนยันอีเมล',
    verification_description: 'รหัสยืนยันได้ถูกส่งไปยังอีเมล {{email_address}} ของคุณ',
    success: 'เชื่อมต่ออีเมลหลักเรียบร้อยแล้ว',
  },
  phone: {
    title: 'เชื่อมต่อหมายเลขโทรศัพท์',
    description: 'เชื่อมต่อหมายเลขโทรศัพท์เพื่อใช้เข้าสู่ระบบหรือช่วยกู้คืนบัญชี',
    verification_title: 'กรอกรหัสยืนยัน SMS',
    verification_description: 'ได้ส่งรหัสยืนยันไปยังโทรศัพท์ {{phone_number}} แล้ว',
    success: 'เชื่อมต่อโทรศัพท์หลักเรียบร้อยแล้ว',
  },
  username: {
    title: 'ตั้งชื่อผู้ใช้',
    description: 'ชื่อผู้ใช้ต้องมีเฉพาะตัวอักษร ตัวเลข และขีดล่างเท่านั้น',
    policy_description: '{{requirements}}',
    success: 'อัปเดตชื่อผู้ใช้เรียบร้อยแล้ว',
  },
  security: {
    add: 'เพิ่ม',
    change: 'เปลี่ยน',
    remove: 'ลบ',
    not_set: 'ยังไม่ได้ตั้งค่า',
    social_sign_in: 'การเข้าสู่ระบบด้วยโซเชียล',
    social_not_linked: 'ยังไม่ได้เชื่อมโยง',
    email_phone: 'อีเมล / โทรศัพท์',
    email: 'อีเมล',
    phone: 'โทรศัพท์',
    password: 'รหัสผ่าน',
    configured: 'ตั้งค่าแล้ว',
    not_configured: 'ยังไม่ได้ตั้งค่า',
    two_step_verification: 'การยืนยันแบบ 2 ขั้นตอน',
    authenticator_app: 'แอป Authenticator',
    passkeys: 'Passkeys',
    backup_codes: 'รหัสสำรอง',
    email_verification_code: 'รหัสยืนยันทางอีเมล',
    phone_verification_code: 'รหัสยืนยันทางโทรศัพท์',
    passkeys_count_one: '{{count}} passkey',
    passkeys_count_few: '{{count}} passkeys',
    passkeys_count_other: '{{count}} passkeys',
    backup_codes_count_one: 'เหลือ {{count}} รหัส',
    backup_codes_count_few: 'เหลือ {{count}} รหัส',
    backup_codes_count_other: 'เหลือ {{count}} รหัส',
    manage: 'จัดการ',
    turn_on_2_step_verification_description:
      'เพิ่มชั้นความปลอดภัยเพิ่มเติม คุณจะถูกขอให้ทำการยืนยันขั้นตอนที่สองเมื่อลงชื่อเข้าใช้',
    two_step_verification_incomplete_description: 'การยืนยันตัวตนสองขั้นตอนเปิดอยู่ แต่ยังไม่มีผล',
    two_step_verification_off_description:
      'การตั้งค่าการยืนยันตัวตนสองขั้นตอนของคุณปิดอยู่ นโยบายความปลอดภัยอาจยังกำหนดให้ต้องยืนยันเพิ่มเติม',
    turn_off_2_step_verification: 'ปิดการยืนยันตัวตนสองขั้นตอน',
    turn_off_2_step_verification_description:
      'การปิดการยืนยันตัวตนสองขั้นตอนจะลบชั้นการป้องกันเพิ่มเติมออกจากบัญชีของคุณเมื่อลงชื่อเข้าใช้ คุณแน่ใจหรือไม่ว่าต้องการดำเนินการต่อ?',
    disable_2_step_verification: 'ปิด',
    no_verification_method_warning:
      'การตั้งค่ายังไม่เสร็จสมบูรณ์ เพิ่มวิธีการยืนยันตัวตนด้านล่างเพื่อตั้งค่าการยืนยันตัวตนสองขั้นตอนให้เสร็จ',
    two_step_verification_load_failed:
      'ไม่สามารถโหลดการตั้งค่าการยืนยันตัวตนสองขั้นตอนได้ โปรดลองอีกครั้ง',
    two_step_verification_retry: 'ลองอีกครั้ง',
    passkey_sign_in_prompt: 'แจ้งให้ตั้งค่า passkey',
    passkey_sign_in_prompt_description:
      'เมื่อเปิดใช้งาน คุณจะถูกขอให้ตั้งค่า passkey เพื่อการลงชื่อเข้าใช้ที่รวดเร็วและปลอดภัยยิ่งขึ้น',
    account_removal: 'การลบบัญชี',
    delete_your_account: 'ลบบัญชีของคุณ',
    delete_account: 'ลบบัญชี',
    remove_username_confirmation_title: 'ลบชื่อผู้ใช้',
    remove_username_confirmation_description:
      'เมื่อลบแล้ว คุณจะไม่สามารถลงชื่อเข้าใช้ด้วยชื่อผู้ใช้นี้ได้อีก คุณแน่ใจหรือไม่ว่าต้องการดำเนินการต่อ?',
    remove_email_confirmation_title: 'ลบที่อยู่อีเมล',
    remove_email_confirmation_description:
      'เมื่อลบแล้ว คุณจะไม่สามารถลงชื่อเข้าใช้ด้วยที่อยู่อีเมลนี้ได้อีก คุณแน่ใจหรือไม่ว่าต้องการดำเนินการต่อ?',
    remove_phone_confirmation_title: 'ลบหมายเลขโทรศัพท์',
    remove_phone_confirmation_description:
      'เมื่อลบแล้ว คุณจะไม่สามารถลงชื่อเข้าใช้ด้วยหมายเลขโทรศัพท์นี้ได้อีก คุณแน่ใจหรือไม่ว่าต้องการดำเนินการต่อ?',
    email_removed: 'ลบที่อยู่อีเมลเรียบร้อยแล้ว',
    phone_removed: 'ลบหมายเลขโทรศัพท์เรียบร้อยแล้ว',
    username_removed: 'ลบชื่อผู้ใช้เรียบร้อยแล้ว',
    remove_email_verification_code_confirmation_title: 'ลบรหัสยืนยันทางอีเมล',
    remove_email_verification_code_confirmation_description:
      'คุณจะไม่ได้รับรหัสยืนยันแบบ 2 ขั้นตอนที่อีเมลนี้อีกต่อไป อีเมลนี้จะยังคงอยู่ในบัญชีของคุณ',
    remove_phone_verification_code_confirmation_title: 'ลบรหัสยืนยันทางโทรศัพท์',
    remove_phone_verification_code_confirmation_description:
      'คุณจะไม่ได้รับรหัสยืนยันแบบ 2 ขั้นตอนที่หมายเลขโทรศัพท์นี้อีกต่อไป หมายเลขโทรศัพท์นี้จะยังคงอยู่ในบัญชีของคุณ',
    trusted_devices: {
      title: 'อุปกรณ์ที่เชื่อถือสำหรับ MFA',
      current_device: 'อุปกรณ์ปัจจุบัน',
      expires_on: 'หมดอายุวันที่ {{date}}',
      unknown_location: 'ไม่ทราบตำแหน่ง',
      remove: 'ลบ',
      removed: 'ลบอุปกรณ์ที่เชื่อถือเรียบร้อยแล้ว',
      loading: 'กำลังโหลด...',
      empty: 'ไม่มีอุปกรณ์ที่เชื่อถือ',
      load_failed: 'โหลดอุปกรณ์ที่เชื่อถือไม่สำเร็จ โปรดลองอีกครั้ง',
      retry: 'ลองอีกครั้ง',
      remove_confirmation_title: 'ลบอุปกรณ์ที่เชื่อถือหรือไม่?',
      remove_confirmation_description:
        'คุณจะต้องทำ MFA อีกครั้งบนอุปกรณ์นี้เมื่อลงชื่อเข้าใช้ครั้งถัดไป เซสชันปัจจุบันของคุณจะยังคงทำงานอยู่',
    },
    personal_access_tokens: {
      title: 'โทเค็นการเข้าถึงส่วนบุคคล',
      description:
        'ใช้โทเค็นการเข้าถึงส่วนบุคคลเพื่อยืนยันตัวตนกับ API ในนามของคุณ โทเค็นจะยังคงใช้งานได้จนกว่าจะหมดอายุหรือถูกเพิกถอน แม้ว่าคุณจะออกจากระบบหรือเปลี่ยนรหัสผ่านก็ตาม',
      create: 'สร้างโทเค็นใหม่',
      created_at: 'สร้างเมื่อ {{date}}',
      expires_on: 'หมดอายุวันที่ {{date}}',
      expired_on: 'หมดอายุเมื่อ {{date}}',
      expired: 'หมดอายุแล้ว',
      never_expires: 'ไม่มีวันหมดอายุ',
      never_expires_warning:
        'โทเค็นนี้ไม่มีวันหมดอายุ เพื่อความปลอดภัยที่ดียิ่งขึ้น โปรดสร้างโทเค็นใหม่ที่มีวันหมดอายุและเพิกถอนโทเค็นนี้',
      rename: 'เปลี่ยนชื่อ',
      revoke: 'เพิกถอน',
      loading: 'กำลังโหลด...',
      empty: 'ไม่มีโทเค็นการเข้าถึงส่วนบุคคล',
      load_failed: 'ไม่สามารถโหลดโทเค็นการเข้าถึงส่วนบุคคลได้ โปรดลองอีกครั้ง',
      retry: 'ลองอีกครั้ง',
      create_modal_title: 'สร้างโทเค็นการเข้าถึงส่วนบุคคล',
      create_modal_description: 'ตั้งชื่อโทเค็นเพื่ออธิบายการใช้งานและเลือกระยะเวลาหมดอายุ',
      token_name: 'ชื่อโทเค็น',
      token_name_placeholder: 'โทเค็นของฉัน',
      expiration: 'การหมดอายุ',
      expiration_days: '{{count}} วัน',
      created_modal_title: 'สร้างโทเค็นการเข้าถึงส่วนบุคคลแล้ว',
      show_once_warning: 'คุณจะไม่สามารถดูโทเค็นนี้ได้อีก คัดลอกไว้ตอนนี้และเก็บไว้ในที่ปลอดภัย',
      copied: 'คัดลอกโทเค็นการเข้าถึงส่วนบุคคลแล้ว',
      rename_modal_title: 'เปลี่ยนชื่อโทเค็นการเข้าถึงส่วนบุคคล',
      rename_modal_description: 'ป้อนชื่อใหม่สำหรับโทเค็นการเข้าถึงส่วนบุคคลนี้',
      renamed: 'เปลี่ยนชื่อโทเค็นการเข้าถึงส่วนบุคคลเรียบร้อยแล้ว',
      revoke_confirmation_title: 'เพิกถอนโทเค็นการเข้าถึงส่วนบุคคลหรือไม่?',
      revoke_confirmation_description:
        'แอปพลิเคชันหรือสคริปต์ใดๆ ที่ใช้ "{{name}}" จะสูญเสียการเข้าถึงทันที คุณแน่ใจหรือไม่ว่าต้องการดำเนินการต่อ?',
      revoked: 'เพิกถอนโทเค็นการเข้าถึงส่วนบุคคลเรียบร้อยแล้ว',
    },
  },
  social: {
    linked: 'เชื่อมโยง {{connector}} สำเร็จแล้ว',
    not_enabled:
      'วิธีการเข้าสู่ระบบผ่านโซเชียลนี้ยังไม่ได้เปิดใช้งาน โปรดติดต่อผู้ดูแลระบบเพื่อขอความช่วยเหลือ',
    removed: 'นำ {{connector}} ออกสำเร็จแล้ว',
    remove_confirmation_title: 'ลบบัญชีโซเชียล',
    remove_confirmation_description:
      'หากคุณลบ {{connector}} คุณอาจไม่สามารถลงชื่อเข้าใช้ด้วยบัญชีนี้ได้จนกว่าจะเพิ่มอีกครั้ง',
  },
  password: {
    title: 'ตั้งรหัสผ่าน',
    description: 'สร้างรหัสผ่านใหม่เพื่อความปลอดภัยของบัญชี',
    success: 'อัปเดตรหัสผ่านเรียบร้อยแล้ว',
  },
  code_verification: {
    send: 'ส่งรหัสยืนยัน',
    resend: 'ยังไม่ได้รับใช่ไหม? <a>ส่งรหัสยืนยันอีกครั้ง</a>',
    resend_countdown: 'ยังไม่ได้รับใช่ไหม? ส่งใหม่ได้หลัง {{seconds}} วินาที',
  },
  email_verification: {
    email_label: 'ที่อยู่อีเมล',
  },
  phone_verification: {
    phone_label: 'หมายเลขโทรศัพท์',
  },
  mfa: {
    totp_already_added: 'คุณได้เพิ่มแอป Authenticator แล้ว โปรดลบแอปที่มีอยู่ก่อน',
    totp_not_enabled:
      'แอป Authenticator OTP ไม่ได้เปิดใช้งาน กรุณาติดต่อผู้ดูแลระบบเพื่อขอความช่วยเหลือ',
    backup_code_already_added: 'คุณมีรหัสสำรองที่ใช้งานอยู่แล้ว โปรดใช้หรือลบออกก่อนที่จะสร้างใหม่',
    backup_code_not_enabled: 'รหัสสำรองไม่ได้เปิดใช้งาน กรุณาติดต่อผู้ดูแลระบบเพื่อขอความช่วยเหลือ',
    backup_code_requires_other_mfa: 'รหัสสำรองต้องมีการตั้งค่าวิธี MFA อื่นก่อน',
    passkey_not_enabled: 'Passkey ไม่ได้เปิดใช้งาน กรุณาติดต่อผู้ดูแลระบบเพื่อขอความช่วยเหลือ',
    passkey_already_registered: 'Passkey นี้ลงทะเบียนกับบัญชีของคุณแล้ว กรุณาใช้ตัวยืนยันตัวตนอื่น',
  },
  update_success: {
    default: {
      title: 'อัปเดตแล้ว!',
      description: 'ข้อมูลของคุณได้รับการอัปเดตแล้ว',
    },
    email: {
      title: 'อัปเดตอีเมลแล้ว!',
      description: 'ที่อยู่อีเมลของคุณได้รับการอัปเดตเรียบร้อยแล้ว',
    },
    phone: {
      title: 'อัปเดตเบอร์โทรศัพท์แล้ว!',
      description: 'หมายเลขโทรศัพท์ของคุณได้รับการอัปเดตเรียบร้อยแล้ว',
    },
    username: {
      title: 'เปลี่ยนชื่อผู้ใช้แล้ว!',
      description: 'ชื่อผู้ใช้ของคุณได้รับการอัปเดตเรียบร้อยแล้ว',
    },
    password: {
      title: 'เปลี่ยนรหัสผ่านแล้ว!',
      description: 'รหัสผ่านของคุณได้รับการอัปเดตเรียบร้อยแล้ว',
    },
    totp: {
      title: 'เพิ่มแอป Authenticator แล้ว!',
      description: 'แอป Authenticator ของคุณได้รับการเชื่อมต่อกับบัญชีของคุณเรียบร้อยแล้ว',
    },
    totp_replaced: {
      title: 'แอป Authenticator ถูกแทนที่แล้ว!',
      description: 'แอป Authenticator ของคุณถูกแทนที่เรียบร้อยแล้ว',
    },
    backup_code: {
      title: 'สร้างรหัสสำรองแล้ว!',
      description: 'รหัสสำรองของคุณถูกบันทึกแล้ว โปรดเก็บรักษาไว้ในที่ปลอดภัย',
    },
    passkey: {
      title: 'เพิ่ม Passkey แล้ว!',
      description: 'Passkey ของคุณได้รับการเชื่อมต่อกับบัญชีของคุณเรียบร้อยแล้ว',
    },
    social: {
      title: 'เชื่อมต่อบัญชีโซเชียลแล้ว!',
      description: 'บัญชีโซเชียลของคุณได้รับการเชื่อมต่อเรียบร้อยแล้ว',
    },
  },
  backup_code: {
    title: 'รหัสสำรอง',
    description:
      'คุณสามารถใช้รหัสสำรองเหล่านี้เพื่อเข้าถึงบัญชีของคุณหากมีปัญหาในการยืนยันตัวตนแบบ 2 ขั้นตอน แต่ละรหัสสามารถใช้ได้เพียงครั้งเดียว',
    copy_hint: 'คัดลอกและเก็บรักษาไว้ในที่ปลอดภัย',
    generate_new_title: 'สร้างรหัสสำรองใหม่',
    generate_new: 'สร้างรหัสสำรองใหม่',
  },
  passkey: {
    title: 'Passkeys',
    added: 'เพิ่มเมื่อ: {{date}}',
    last_used: 'ใช้ล่าสุด: {{date}}',
    never_used: 'ไม่เคยใช้',
    unnamed: 'Passkey ไม่มีชื่อ',
    renamed: 'เปลี่ยนชื่อ Passkey เรียบร้อยแล้ว',
    deleted: 'ลบ Passkey เรียบร้อยแล้ว',
    add_another_title: 'เพิ่ม Passkey อีกอัน',
    add_another_description:
      'ลงทะเบียน Passkey ของคุณโดยใช้ไบโอเมตริกซ์ของอุปกรณ์ กุญแจความปลอดภัย (เช่น YubiKey) หรือวิธีอื่นที่มี',
    add_passkey: 'เพิ่ม Passkey',
    delete_confirmation_title: 'ลบ Passkey ของคุณ',
    delete_confirmation_description: 'หากคุณลบ Passkey นี้ คุณจะไม่สามารถใช้เพื่อยืนยันตัวตนได้',
    rename_passkey: 'เปลี่ยนชื่อ Passkey',
    rename_description: 'ป้อนชื่อใหม่สำหรับ Passkey นี้',
    name_this_passkey: 'ตั้งชื่อ Passkey ของอุปกรณ์นี้',
    name_passkey_description:
      'คุณยืนยันอุปกรณ์นี้สำหรับการยืนยันตัวตนแบบ 2 ขั้นตอนสำเร็จแล้ว ปรับแต่งชื่อเพื่อให้จดจำได้หากคุณมีหลายคีย์',
    name_input_label: 'ชื่อ',
  },
  sessions: {
    page_title: 'เซสชัน',
    page_description: 'จัดการเซสชันที่ใช้งานอยู่และแอปพลิเคชันบุคคลที่สามที่ได้รับอนุญาต',
    title: 'เซสชัน',
    current_session: 'เซสชันปัจจุบัน',
    signed_in_at: 'เข้าสู่ระบบเมื่อ {{date}}',
    revoke_session: 'ออกจากระบบ',
    revoke_session_title: 'ออกจากระบบเซสชัน',
    revoke_session_description:
      'การดำเนินการนี้จะออกจากระบบเซสชันและเพิกถอนการเข้าถึงที่เกี่ยวข้องทั้งหมด คุณแน่ใจหรือไม่ว่าต้องการดำเนินการต่อ?',
    no_other_sessions: 'ไม่มีเซสชันที่ใช้งานอยู่อื่น',
    loading: 'กำลังโหลด...',
    third_party_apps_title: 'แอปบุคคลที่สาม',
    no_third_party_apps: 'ไม่มีแอปพลิเคชันบุคคลที่สามที่ได้รับอนุญาต',
    third_party_apps_load_failed: 'โหลดแอปบุคคลที่สามไม่สำเร็จ โปรดลองอีกครั้ง',
    granted_at: 'อนุญาตเมื่อ {{date}}',
    no_active_device_authorizations: 'ไม่มีการอนุญาตบนอุปกรณ์ที่ยังใช้งานอยู่',
    organizations: 'องค์กร:',
    show_more: 'แสดงอีก {{count}} รายการ',
    show_less: 'แสดงน้อยลง',
    revoke_access: 'เพิกถอนการเข้าถึง',
    revoke_access_title: 'เพิกถอนการเข้าถึงหรือไม่',
    revoke_access_label: 'เพิกถอนสิทธิ์ของ {{app}} ในการเข้าถึง {{organization}}',
    revoke_access_description:
      'ระบบจะเพิกถอนสิทธิ์ของ {{app}} ในการเข้าถึง {{organization}} บนอุปกรณ์ทุกเครื่อง โดยไม่เปลี่ยนแปลงสมาชิกภาพของคุณหรือสิทธิ์เข้าถึงบัญชีส่วนตัวและองค์กรอื่น ๆ',
    revoke_all: 'เพิกถอนการเข้าถึงทั้งหมด',
    revoke_all_title: 'เพิกถอนการเข้าถึงทั้งหมดหรือไม่',
    revoke_all_description:
      'ระบบจะเพิกถอนสิทธิ์ของ {{app}} ในการเข้าถึงบัญชีของคุณบนอุปกรณ์ทุกเครื่องและลบความยินยอมในการเข้าถึงองค์กรทั้งหมดของแอปนี้ คุณจะยังคงอยู่ในระบบ คุณต้องอนุญาตแอปอีกครั้งเพื่อคืนสิทธิ์การเข้าถึง',
    revoke_personal_description:
      'ระบบจะเพิกถอนสิทธิ์ของ {{app}} ในการเข้าถึงบัญชีของคุณบนอุปกรณ์ทุกเครื่อง คุณจะยังคงอยู่ในระบบ คุณต้องอนุญาตแอปอีกครั้งเพื่อคืนสิทธิ์การเข้าถึง',
    revoke_organizations_description:
      'ระบบจะลบความยินยอมทั้งหมดที่คุณให้ {{app}} เข้าถึงองค์กรต่อไปนี้: {{organizations}} คุณต้องอนุญาตแอปอีกครั้งเพื่อคืนสิทธิ์การเข้าถึง',
    token_warning: 'โทเค็นการเข้าถึงที่ออกไปแล้วอาจยังใช้ได้จนกว่าจะหมดอายุ',
    dynamic_app: 'แอปแบบไดนามิก',
    client_id: 'Client ID: {{clientId}}',
    revoke_grant: 'ลบ',
    revoke_grant_title: 'ลบการเข้าถึงแอปบุคคลที่สาม',
    revoke_grant_description:
      'การดำเนินการนี้จะเพิกถอนการเข้าถึงที่มอบให้แอปพลิเคชันนี้ โทเค็นการเข้าถึงที่ออกไปก่อนหน้านี้อาจยังใช้งานได้จนกว่าจะหมดอายุ คุณแน่ใจหรือไม่ว่าต้องการดำเนินการต่อ?',
    revoke_grant_failed: 'การเพิกถอนสิทธิ์บางรายการล้มเหลว กรุณาลองอีกครั้ง',
  },
};

export default Object.freeze(account_center);
/* eslint-enable max-lines */
