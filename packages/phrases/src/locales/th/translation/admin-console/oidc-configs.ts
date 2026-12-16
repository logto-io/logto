const oidc_configs = {
  sessions_card_title: 'เซสชัน Logto',
  sessions_card_description:
    'ปรับแต่งนโยบายเซสชันที่จัดเก็บโดยเซิร์ฟเวอร์การอนุญาตของ Logto โดยจะบันทึกสถานะการยืนยันตัวตนส่วนกลางของผู้ใช้เพื่อเปิดใช้งาน SSO และรองรับการยืนยันตัวตนใหม่แบบเงียบข้ามแอป',
  session_max_ttl_in_days: 'อายุการใช้งานสูงสุดของเซสชัน (TTL) เป็นวัน',
  session_max_ttl_in_days_tip:
    'ขีดจำกัดอายุการใช้งานแบบตายตัวนับจากเวลาที่สร้างเซสชัน ไม่ว่ามีกิจกรรมหรือไม่ เซสชันจะสิ้นสุดเมื่อครบระยะเวลาคงที่นี้',
  cloud_private_key_rotation_notice:
    'ใน Logto Cloud การหมุนเวียนคีย์ส่วนตัวจะมีผลหลังจากช่วงผ่อนผัน 4 ชั่วโมง',
  conformance_card_title: 'การปฏิบัติตามมาตรฐาน OIDC',
  conformance_card_description:
    'เลือกว่าจะให้โทเค็น ID และการตอบกลับ userinfo เป็นไปตามมาตรฐาน OIDC อย่างเคร่งครัดหรือไม่',
  updated_at_in_seconds: 'ส่งคืน `updated_at` ในหน่วยวินาที',
  updated_at_in_seconds_description:
    'ส่งคืน `updated_at` เป็นจำนวนวินาทีที่ผ่านไปนับจาก Unix epoch ตามข้อกำหนดของ OIDC เมื่อการตั้งค่านี้ปิดอยู่ Logto จะใช้รูปแบบเดิมที่มีหน่วยเป็นมิลลิวินาที การเปลี่ยนการตั้งค่านี้ยังส่งผลต่อแอป SAML ที่แมป `updated_at` ด้วย',
};

export default Object.freeze(oidc_configs);
