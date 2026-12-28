const verification_code = {
  phone_email_empty: 'Both phone and email are empty.',
  phone_number_not_allowed: 'This phone number is not allowed to receive verification codes.',
  not_found: 'Verification code not found. Please send verification code first.',
  phone_mismatch: 'Phone mismatch. Please request a new verification code.',
  email_mismatch: 'Email mismatch. Please request a new verification code.',
  code_mismatch: 'Invalid verification code.',
  expired: 'Verification code has expired. Please request a new verification code.',
  exceed_max_try:
    'Verification code retries limitation exceeded. Please request a new verification code.',
  provider_unavailable:
    'Unable to check the verification code right now. Please try again or request a new verification code.',
};

export default Object.freeze(verification_code);
