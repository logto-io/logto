/* eslint-disable max-lines -- Locale catalog mirrors the complete Account Center phrase schema. */
const account_center = {
  home: {
    title: 'ページが見つかりません',
    description: 'このページは利用できません。',
  },
  page: {
    title: 'アカウント',
    security_title: 'セキュリティ',
    security_description: 'アカウントの安全を確保するために、ここでアカウント設定を変更できます。',
    profile_title: '個人情報',
    profile_description: 'ここで個人情報を変更できます。',
    sidebar_personal_info: '個人情報',
    sidebar_security: 'セキュリティ',
    sidebar_sessions: 'セッション',
    support: 'サポート',
    user_menu: 'ユーザーメニュー',
    sign_out: 'サインアウト',
  },
  verification: {
    error_send_failed: '認証コードの送信に失敗しました。しばらくしてからもう一度お試しください。',
    error_invalid_code: '認証コードが無効か、有効期限が切れています。',
    error_verify_failed: '認証に失敗しました。もう一度コードを入力してください。',
    step_up_not_completed: '本人確認が完了しませんでした。アカウントは変更されていません。',
  },
  email: {
    title: 'メールをリンク',
    description: 'メールをリンクしてサインインやアカウント復旧に役立てましょう。',
    verification_title: 'メール認証コードを入力',
    verification_description: '認証コードをメールアドレス {{email_address}} に送信しました。',
    success: 'メインのメールアドレスをリンクしました。',
  },
  phone: {
    title: '電話番号をリンク',
    description: 'サインインやアカウント復旧のために電話番号をリンクします。',
    verification_title: 'SMS認証コードを入力',
    verification_description: '認証コードを電話番号 {{phone_number}} に送信しました。',
    success: 'メインの電話番号をリンクしました。',
  },
  username: {
    title: 'ユーザー名を設定',
    description: 'ユーザー名は英数字とアンダースコアのみ使用できます。',
    policy_description: '{{requirements}}',
    success: 'ユーザー名を更新しました。',
  },
  security: {
    add: '追加',
    change: '変更',
    remove: '削除',
    not_set: '未設定',
    social_sign_in: 'ソーシャルサインイン',
    social_not_linked: '未連携',
    email_phone: 'メールアドレス / 電話番号',
    email: 'メールアドレス',
    phone: '電話番号',
    password: 'パスワード',
    configured: '設定済み',
    not_configured: '未設定',
    two_step_verification: '2段階認証',
    authenticator_app: '認証アプリ',
    passkeys: 'パスキー',
    backup_codes: 'バックアップコード',
    email_verification_code: 'メール認証コード',
    phone_verification_code: '電話認証コード',
    passkeys_count_one: '{{count}} 個のパスキー',
    passkeys_count_few: '{{count}} 個のパスキー',
    passkeys_count_other: '{{count}} 個のパスキー',
    backup_codes_count_one: '{{count}} 個のコード',
    backup_codes_count_few: '{{count}} 個のコード',
    backup_codes_count_other: '{{count}} 個のコード',
    manage: '管理',
    turn_on_2_step_verification_description:
      'セキュリティを強化します。サインイン時に2段階目の認証が求められます。',
    two_step_verification_incomplete_description:
      '2段階認証はオンですが、まだ有効になっていません。',
    two_step_verification_off_description:
      '2段階認証の設定はオフです。セキュリティポリシーにより、追加の認証が求められる場合があります。',
    turn_off_2_step_verification: '2段階認証を無効にする',
    turn_off_2_step_verification_description:
      '2段階認証を無効にすると、サインイン時の追加の保護レイヤーが削除されます。続行してもよろしいですか？',
    disable_2_step_verification: '無効にする',
    no_verification_method_warning:
      '設定が完了していません。下の認証方法を追加して、2段階認証の設定を完了してください。',
    two_step_verification_load_failed:
      '2段階認証の設定を読み込めませんでした。もう一度お試しください。',
    two_step_verification_retry: '再試行',
    passkey_sign_in_prompt: 'パスキーの設定を促す',
    passkey_sign_in_prompt_description:
      'オンにすると、より速く安全なサインインのためにパスキーの設定を求められます。',
    account_removal: 'アカウント削除',
    delete_your_account: 'アカウントを削除',
    delete_account: 'アカウントを削除',
    remove_username_confirmation_title: 'ユーザー名を削除',
    remove_username_confirmation_description:
      '削除すると、このユーザー名でサインインできなくなります。続行しますか？',
    remove_email_confirmation_title: 'メールアドレスを削除',
    remove_email_confirmation_description:
      '削除すると、このメールアドレスでサインインできなくなります。続行しますか？',
    remove_phone_confirmation_title: '電話番号を削除',
    remove_phone_confirmation_description:
      '削除すると、この電話番号でサインインできなくなります。続行しますか？',
    email_removed: 'メールアドレスが正常に削除されました。',
    phone_removed: '電話番号が正常に削除されました。',
    username_removed: 'ユーザー名が正常に削除されました。',
    remove_email_verification_code_confirmation_title: 'メール認証コードを削除',
    remove_email_verification_code_confirmation_description:
      'このメールアドレスで2段階認証コードを受け取らなくなります。メールアドレスはアカウントに残ります。',
    remove_phone_verification_code_confirmation_title: '電話認証コードを削除',
    remove_phone_verification_code_confirmation_description:
      'この電話番号で2段階認証コードを受け取らなくなります。電話番号はアカウントに残ります。',
    trusted_devices: {
      title: 'MFA 信頼済みデバイス',
      current_device: '現在のデバイス',
      expires_on: '{{date}} に期限切れ',
      unknown_location: '不明な場所',
      remove: '削除',
      removed: '信頼済みデバイスを削除しました。',
      loading: '読み込み中...',
      empty: '信頼済みデバイスはありません。',
      load_failed: '信頼済みデバイスを読み込めませんでした。もう一度お試しください。',
      retry: '再試行',
      remove_confirmation_title: '信頼済みデバイスを削除しますか？',
      remove_confirmation_description:
        '次回このデバイスでサインインするときは、MFA をもう一度完了する必要があります。現在のセッションは引き続き有効です。',
    },
    personal_access_tokens: {
      title: 'パーソナルアクセストークン',
      description:
        '個人用アクセストークンを使用して、あなたに代わって API で認証できます。サインアウトやパスワード変更を行っても、有効期限が切れるか失効させるまで有効なままになります。',
      create: '新しいトークンを作成',
      created_at: '{{date}} に作成',
      expires_on: '{{date}} に期限切れ',
      expired_on: '{{date}} に期限切れ',
      expired: '期限切れ',
      never_expires: '無期限',
      never_expires_warning:
        'このトークンには有効期限がありません。セキュリティ向上のため、有効期限付きの新しいトークンを作成してこのトークンを失効させてください。',
      rename: '名前を変更',
      revoke: '失効',
      loading: '読み込み中...',
      empty: 'パーソナルアクセストークンはありません。',
      load_failed: 'パーソナルアクセストークンを読み込めませんでした。もう一度お試しください。',
      retry: '再試行',
      create_modal_title: 'パーソナルアクセストークンを作成',
      create_modal_description: 'トークンにわかりやすい名前を付け、有効期限を選択してください。',
      token_name: 'トークン名',
      token_name_placeholder: 'マイトークン',
      expiration: '有効期限',
      expiration_days: '{{count}} 日',
      created_modal_title: 'パーソナルアクセストークンを作成しました',
      show_once_warning:
        'このトークンは二度と表示されません。今すぐコピーして安全な場所に保管してください。',
      copied: 'パーソナルアクセストークンをコピーしました。',
      rename_modal_title: 'パーソナルアクセストークンの名前を変更',
      rename_modal_description: 'このパーソナルアクセストークンの新しい名前を入力してください。',
      renamed: 'パーソナルアクセストークンの名前を変更しました。',
      revoke_confirmation_title: 'パーソナルアクセストークンを失効させますか？',
      revoke_confirmation_description:
        '「{{name}}」を使用しているアプリケーションやスクリプトは直ちにアクセスできなくなります。続行してもよろしいですか？',
      revoked: 'パーソナルアクセストークンを失効させました。',
    },
  },
  social: {
    linked: '{{connector}}の連携に成功しました。',
    not_enabled:
      'このソーシャルサインイン方法は有効になっていません。管理者にお問い合わせください。',
    removed: '{{connector}}の削除に成功しました。',
    remove_confirmation_title: 'ソーシャルアカウントを削除',
    remove_confirmation_description:
      '{{connector}}を削除すると、再度追加するまでそのアカウントでサインインできなくなる可能性があります。',
  },
  password: {
    title: 'パスワードを設定',
    description: 'アカウントを守るために新しいパスワードを作成してください。',
    success: 'パスワードを更新しました。',
  },
  code_verification: {
    send: '認証コードを送信',
    resend: 'まだ届きませんか？ <a>認証コードを再送</a>',
    resend_countdown: 'まだ届きませんか？ {{seconds}} 秒後に再送できます',
  },
  email_verification: {
    email_label: 'メールアドレス',
  },
  phone_verification: {
    phone_label: '電話番号',
  },
  mfa: {
    totp_already_added: '認証アプリはすでに追加されています。まず既存のものを削除してください。',
    totp_not_enabled: '認証アプリ OTP は有効になっていません。管理者にお問い合わせください。',
    backup_code_already_added:
      'すでに有効なバックアップコードがあります。新しいコードを生成する前に、これらを使用するか削除してください。',
    backup_code_not_enabled:
      'バックアップコードは有効になっていません。管理者にお問い合わせください。',
    backup_code_requires_other_mfa:
      'バックアップコードを使用するには、まず他の MFA メソッドを設定する必要があります。',
    passkey_not_enabled: 'パスキーが有効になっていません。管理者にお問い合わせください。',
    passkey_already_registered:
      'このパスキーはすでにアカウントに登録されています。別の認証器をご使用ください。',
  },
  update_success: {
    default: {
      title: '更新しました！',
      description: 'あなたの情報が更新されました。',
    },
    email: {
      title: 'メールアドレスを更新しました！',
      description: 'メールアドレスが正常に更新されました。',
    },
    phone: {
      title: '電話番号を更新しました！',
      description: '電話番号が正常に更新されました。',
    },
    username: {
      title: 'ユーザー名を変更しました！',
      description: 'ユーザー名が正常に更新されました。',
    },
    password: {
      title: 'パスワードを変更しました！',
      description: 'パスワードが正常に更新されました。',
    },
    totp: {
      title: '認証アプリを追加しました！',
      description: '認証アプリがアカウントに正常にリンクされました。',
    },
    totp_replaced: {
      title: '認証アプリが置き換えられました！',
      description: '認証アプリが正常に置き換えられました。',
    },
    backup_code: {
      title: 'バックアップコードが生成されました！',
      description: 'バックアップコードが保存されました。安全な場所に保管してください。',
    },
    passkey: {
      title: 'パスキーが追加されました！',
      description: 'パスキーがアカウントに正常にリンクされました。',
    },
    social: {
      title: 'ソーシャルアカウントをリンクしました！',
      description: 'ソーシャルアカウントが正常にリンクされました。',
    },
  },
  backup_code: {
    title: 'バックアップコード',
    description:
      '2段階認証で問題が発生した場合、これらのバックアップコードのいずれかを使用してアカウントにアクセスできます。各コードは1回のみ使用できます。',
    copy_hint: 'コピーして安全な場所に保存してください。',
    generate_new_title: '新しいバックアップコードを生成',
    generate_new: '新しいバックアップコードを生成',
  },
  passkey: {
    title: 'パスキー',
    added: '追加日: {{date}}',
    last_used: '最後の使用: {{date}}',
    never_used: '未使用',
    unnamed: '名前なしのパスキー',
    renamed: 'パスキーの名前を変更しました。',
    deleted: 'パスキーが削除されました。',
    add_another_title: '別のパスキーを追加',
    add_another_description:
      'デバイスの生体認証、セキュリティキー（例: YubiKey）、またはその他の利用可能な方法を使用してパスキーを登録してください。',
    add_passkey: 'パスキーを追加',
    delete_confirmation_title: 'パスキーを削除',
    delete_confirmation_description: 'このパスキーを削除すると、認証に使用できなくなります。',
    rename_passkey: 'パスキー名を変更',
    rename_description: 'このパスキーの新しい名前を入力してください。',
    name_this_passkey: 'このデバイスのパスキーに名前を付ける',
    name_passkey_description:
      'このデバイスの2段階認証の確認が完了しました。複数のキーがある場合に識別できるよう名前をカスタマイズしてください。',
    name_input_label: '名前',
  },
  sessions: {
    page_title: 'セッション',
    page_description:
      'アクティブなセッションと認可済みサードパーティアプリケーションを管理します。',
    title: 'セッション',
    current_session: '現在のセッション',
    signed_in_at: '{{date}} にサインイン',
    revoke_session: 'サインアウト',
    revoke_session_title: 'セッションからサインアウト',
    revoke_session_description:
      'このセッションからサインアウトし、関連するすべてのアクセスを取り消します。続行しますか？',
    no_other_sessions: '他にアクティブなセッションはありません。',
    loading: '読み込み中...',
    third_party_apps_title: 'サードパーティアプリ',
    no_third_party_apps: '認可済みのサードパーティアプリケーションはありません。',
    third_party_apps_load_failed:
      'サードパーティアプリを読み込めませんでした。もう一度お試しください。',
    granted_at: '{{date}} に認可',
    no_active_device_authorizations: '有効なデバイス認可はありません',
    organizations: '認可済みの組織：',
    show_more: 'さらに {{count}} 件を表示',
    show_less: '折りたたむ',
    revoke_access: 'アクセスを取り消す',
    revoke_access_title: 'アクセスを取り消しますか？',
    revoke_access_label: '{{app}} の {{organization}} へのアクセスを取り消す',
    revoke_access_description:
      'すべてのデバイスで {{app}} の {{organization}} へのアクセスを取り消します。組織への所属や、個人アカウントと他の組織へのアクセス許可は変わりません。',
    revoke_all: 'すべてのアクセスを取り消す',
    revoke_all_title: 'すべてのアクセスを取り消しますか？',
    revoke_all_description:
      'すべてのデバイスで {{app}} のアカウントへのアクセスを取り消します。このアプリに許可したすべての組織へのアクセスも取り消します。サインインしたままになります。アクセスを復元するには、アプリを再度認可する必要があります。',
    revoke_personal_description:
      'すべてのデバイスで {{app}} のアカウントへのアクセスを取り消します。サインインしたままになります。アクセスを復元するには、アプリを再度認可する必要があります。',
    revoke_organizations_description:
      '{{app}} に許可した次のすべての組織へのアクセスを取り消します：{{organizations}}。アクセスを復元するには、アプリを再度認可する必要があります。',
    token_warning: '発行済みのアクセストークンは、有効期限まで使用できる場合があります。',
    dynamic_app: 'ダイナミックアプリ',
    client_id: 'クライアント ID: {{clientId}}',
    revoke_grant: '削除',
    revoke_grant_title: 'サードパーティアプリのアクセスを削除',
    revoke_grant_description:
      'このアプリケーションに付与されたアクセスを取り消します。すでに発行されたアクセストークンは、有効期限が切れるまで有効なままの場合があります。続行しますか？',
    revoke_grant_failed: '一部の認可の取り消しに失敗しました。もう一度お試しください。',
  },
};

export default Object.freeze(account_center);
/* eslint-enable max-lines */
