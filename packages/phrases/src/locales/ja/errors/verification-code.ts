const verification_code = {
  phone_email_empty: '電話番号とEメールの両方が空です。',
  phone_number_not_allowed: 'この電話番号は認証コードを受信できません。',
  not_found: '検証コードが見つかりません。先に検証コードを送信してください。',
  phone_mismatch: '電話番号が一致しません。新しい検証コードをリクエストしてください。',
  email_mismatch: 'Eメールが一致しません。新しい検証コードをリクエストしてください。',
  code_mismatch: '無効な検証コードです。',
  expired: '検証コードの有効期限が切れました。新しい検証コードをリクエストしてください。',
  exceed_max_try:
    '検証コードのリトライ上限を超えました。新しい検証コードをリクエストしてください。',
  provider_unavailable:
    '現在、検証コードを確認できません。もう一度お試しになるか、新しい検証コードをリクエストしてください。',
};

export default Object.freeze(verification_code);
