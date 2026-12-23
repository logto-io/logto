const user = {
  id_already_in_use: 'このユーザー ID はすでに使用されています。',
  username_already_in_use: 'このユーザー名はすでに使用されています。',
  username_starts_with_number: 'ユーザー名は数字で始めることはできません。',
  username_invalid_charset_hard:
    'ユーザー名には文字、数字、アンダースコアのみを含めることができます。',
  username_too_short: 'ユーザー名が短すぎます。',
  username_too_long: 'ユーザー名が長すぎます。',
  username_uppercase_not_allowed: 'ユーザー名に大文字を含めることはできません。',
  username_lowercase_not_allowed: 'ユーザー名に小文字を含めることはできません。',
  username_numbers_not_allowed: 'ユーザー名に数字を含めることはできません。',
  username_underscore_not_allowed: 'ユーザー名にアンダースコアを含めることはできません。',
  email_already_in_use: 'このメールアドレスは既に別のアカウントに関連付けされています。',
  phone_already_in_use: 'この電話番号は既に別のアカウントに関連付けされています。',
  invalid_email: '無効なメールアドレスです。',
  invalid_phone: '無効な電話番号です。',
  email_not_exist: 'このメールアドレスは登録されていません。',
  phone_not_exist: 'この電話番号は登録されていません。',
  identity_not_exist: 'このソーシャルアカウントは登録されていません。',
  sso_identity_not_exist: 'エンタープライズ SSO アカウントはまだ登録されていません。',
  identity_already_in_use: 'このソーシャルアカウントはすでに別のアカウントに関連付けされています。',
  social_account_exists_in_profile: 'このソーシャルアカウントはすでに関連付けられています。',
  social_provider_already_linked:
    'このプロバイダーの別のアカウントがすでに関連付けられています。そのアカウントまたは別の方法でサインインしてください。',
  cannot_delete_self: '自分自身を削除することはできません。',
  sign_up_method_not_enabled: 'このサインアップ方法は有効化されていません。',
  sign_in_method_not_enabled: 'このサインイン方法は有効化されていません。',
  same_password: '新しいパスワードは、古いパスワードと同じであってはなりません。',
  password_required_in_profile: 'サインインする前にパスワードを設定する必要があります。',
  new_password_required_in_profile: '新しいパスワードを設定する必要があります。',
  password_exists_in_profile: 'すでにパスワードがプロフィールに存在しています。',
  username_required_in_profile: 'サインインする前にユーザー名を設定する必要があります。',
  username_exists_in_profile: 'すでにユーザー名がプロフィールに存在しています。',
  email_required_in_profile: 'サインインする前にメールアドレスを追加する必要があります。',
  email_exists_in_profile: 'すでにメールアドレスがプロフィールに関連付けられています。',
  phone_required_in_profile: 'サインインする前に電話番号を追加する必要があります。',
  phone_exists_in_profile: 'すでに電話番号がプロフィールに関連付けられています。',
  email_or_phone_required_in_profile:
    'サインインする前にメールアドレスまたは電話番号を追加する必要があります。',
  suspended: 'このアカウントは停止されています。',
  user_not_exist: '{{ identifier }}を持つユーザーは存在しません。',
  missing_profile: 'サインインする前に追加情報を提供する必要があります。',
  role_exists: 'このユーザーには既に役割ID {{roleId}}が追加されています。',
  invalid_role_type:
    '役割タイプが無効です。ユーザーにはマシン対マシンの役割を割り当てることはできません。',
  suggest_mfa:
    'アカウントのセキュリティ向上のため、MFAをアカウントに連携することをおすすめします。',
  missing_mfa: 'MFAを追加してからサインインしてください。',
  totp_already_in_use: 'TOTPはすでに使用されています。',
  backup_code_already_in_use: 'バックアップコードはすでに使用されています。',
  email_mfa_already_in_use: 'メール認証コードによる MFA はすでに使用されています。',
  phone_mfa_already_in_use: 'SMS認証コードによる MFA はすでに使用されています。',
  email_mfa_requires_primary_email:
    'メール認証コードによる MFA を使用するには、ユーザーにプライマリメールアドレスが必要です。',
  phone_mfa_requires_primary_phone:
    'SMS認証コードによる MFA を使用するには、ユーザーにプライマリ電話番号が必要です。',
  password_algorithm_required: 'Password algorithm is required.',
  password_and_digest: 'You cannot set both plain text password and password digest.',
  personal_access_token_name_exists: '個人用アクセス トークン名は既に存在します。',
  personal_access_token_limit_exceeded: '有効な個人用アクセストークンは最大 {{limit}} 個までです。',
  personal_access_token_invalid_expiration:
    '有効期限は未来の日時で、現在から {{maxDays}} 日以内である必要があります。',
  totp_secret_invalid: '無効な TOTP シークレットが提供されました。',
  wrong_backup_code_format: 'バックアップコードの形式が無効です。',
  username_required: 'ユーザー名は必須の識別子ですので、null に設定することはできません。',
  email_or_phone_required:
    'メールアドレスまたは電話番号は必須の識別子であり、少なくとも1つが必要です。',
  last_sign_in_method_required:
    'アカウントには少なくとも1つの利用可能なサインイン方法を残す必要があります。',
  email_required: 'メールアドレスは必須の識別子ですので、null に設定することはできません。',
  phone_required: '電話番号は必須の識別子ですので、null に設定することはできません。',
  enterprise_sso_identity_not_exists:
    'ユーザーは、指定された SSO コネクタ ID: {{ ssoConnectorId }} にリンクされたエンタープライズ ID を持っていません。',
  identity_not_exists_in_current_user:
    '指定されたアイデンティティは現在のユーザーアカウントに存在しません。続行する前にアイデンティティをリンクしてください。',
  passkey_preferred: 'パスキーを作成してサインインを簡単にしましょう。',
  retention_requires_dev_tenant: 'ユーザーを保持できるのは開発テナントのみです。',
  retention_limit_exceeded: '開発テナントごとに保持できるユーザーは最大 {{limit}} 人です。',
};

export default Object.freeze(user);
