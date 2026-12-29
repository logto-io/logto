const verification_code = {
  phone_email_empty: '전화번호와 이메일이 모두 비어 있어요.',
  phone_number_not_allowed: '이 전화번호는 인증 코드를 받을 수 없습니다.',
  not_found: '인증 코드를 찾을 수 없어요. 인증 코드를 먼저 요청하세요.',
  phone_mismatch: '전화번호가 맞지 않아요. 새 인증 코드를 요청해 주세요.',
  email_mismatch: '이메일이 맞지 않아요. 새 인증 코드를 요청해 주세요.',
  code_mismatch: '인증 코드가 일치하지 않아요.',
  expired: '인증 코드가 만료되었어요. 새 인증 코드를 요청해 주세요.',
  exceed_max_try: '인증 코드 재시도 한도에 도달했어요. 새 인증 코드를 요청해 주세요.',
  provider_unavailable:
    '지금은 인증 코드를 확인할 수 없어요. 다시 시도하거나 새 인증 코드를 요청해 주세요.',
};

export default Object.freeze(verification_code);
