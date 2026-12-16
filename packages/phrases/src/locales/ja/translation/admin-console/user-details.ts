const user_details = {
  page_title: 'ユーザーの詳細',
  back_to_users: 'ユーザー管理に戻る',
  created_title: 'このユーザーは正常に作成されました',
  created_guide: 'ユーザーがサインインプロセスを支援するための情報です。',
  created_email: 'メールアドレス：',
  created_phone: '電話番号：',
  created_username: 'ユーザー名：',
  created_password: 'パスワード：',
  menu_delete: '削除',
  delete_description: 'この操作は取り消せません。ユーザーが永久に削除されます。',
  deleted: 'ユーザーは正常に削除されました',
  reset_password: {
    reset_title: '本当にパスワードをリセットしますか？',
    generate_title: '本当にパスワードを生成しますか？',
    content: 'この操作は取り消せません。ユーザーのログイン情報がリセットされます。',
    reset_complete: 'このユーザーはリセットされました',
    generate_complete: 'パスワードが生成されました',
    new_password: '新しいパスワード：',
    password: 'パスワード：',
  },
  expire_password: {
    button: '期限切れにする',
    title: 'このパスワードを期限切れにしてもよろしいですか？',
    content:
      'ユーザーは次回のサインイン時にパスワードのリセットを要求されます。この操作は取り消せません。',
    success: 'ユーザーのパスワードが期限切れとしてマークされました。',
    not_enabled_tooltip: 'パスワードの有効期限ポリシーが有効になっていません。',
  },
  tab_settings: '設定',
  tab_roles: 'ユーザー役割',
  tab_logs: 'ユーザーログ',
  tab_organizations: '組織',
  authentication: '認証',
  authentication_description:
    '各ユーザーには、すべてのユーザー情報が含まれるプロファイルがあります。基本データ、ソーシャルアイデンティティ、およびカスタムデータで構成されています。',
  user_profile: 'ユーザープロファイル',
  field_email: 'メールアドレス',
  field_phone: '電話番号',
  field_username: 'ユーザー名',
  field_password: 'パスワード',
  field_name: '名前',
  field_avatar: 'アバター画像のURL',
  field_avatar_placeholder: 'https://your.cdn.domain/avatar.png',
  field_custom_data: 'カスタムデータ',
  field_custom_data_tip:
    'プリディフィンドされたユーザープロパティにリストされていない、追加のユーザー情報（ユーザーが好みの色や言語など）。',
  field_profile: 'プロフィール',
  field_profile_tip:
    'ユーザーのプロパティに含まれていないオープン ID コネクト標準クレーム。すべての不明なプロパティは削除される点に注意してください。詳細については、<a>プロフィールプロパティリファレンス</a> を参照してください。',
  field_connectors: 'ソーシャル接続',
  field_sso_connectors: 'エンタープライズ接続',
  custom_data_invalid: 'カスタムデータは有効な JSON オブジェクトである必要があります',
  profile_invalid: 'プロフィールは有効な JSON オブジェクトである必要があります',
  password_already_set: 'すでにパスワードが設定されています',
  no_password_set: 'パスワードが設定されていません',
  connectors: {
    connectors: 'コネクタ',
    user_id: 'ユーザーID',
    remove: '削除',
    connected: 'このユーザーは複数のソーシャルコネクタに接続しています。',
    not_connected: 'ユーザーはソーシャルコネクタに接続していません',
    deletion_confirmation: '既存の<name/>アイデンティティを削除しています。本当に続行しますか？',
  },
  sso_connectors: {
    connectors: '接続',
    enterprise_id: 'エンタープライズID',
    connected:
      'このユーザーはシングルサインオンのために複数のエンタープライズアイデンティティプロバイダに接続しています。',
    not_connected:
      'ユーザーはシングルサインオンのためにいかなるエンタープライズアイデンティティプロバイダにも接続していません。',
  },
  mfa: {
    field_name: '多要素認証',
    require_mfa: 'MFA の設定を必須にする',
    require_mfa_description:
      'このユーザーはサインインを完了する前に、少なくとも1つの MFA 要素を設定する必要があります。設定をスキップすることはできません。',
    field_description: 'このユーザーは2段階認証要素を有効にしました。',
    name_column: '多要素認証',
    implicit_factor_tip:
      'このユーザーには確認済みのメールアドレスまたは電話番号があるため、設定していなくても2段階認証として扱われます。設定したユーザーのみを対象にするには、多要素認証ページの「メール/SMS による2段階認証」を変更してください。',
    not_counted_factor_tip:
      'このユーザーには対応するプライマリのメールアドレスまたは電話番号がないか、多要素認証ページでこの要素がオフになっているため、この要素は2段階認証として扱われません。削除できます。',
    field_description_empty: 'このユーザーは2段階認証の要因を有効にしていません。',
    deletion_confirmation: '2段階認証の既存の<name/>を削除しています。本当に続行しますか？',
  },
  passkey: {
    field_name: 'パスキー',
    field_description_empty: 'このユーザーはパスキーサインインを有効にしていません。',
    deletion_confirmation:
      'パスキーサインインのために既存の<name/>を削除しています。本当に続行しますか？',
  },
  suspended: '停止中',
  suspend_user: 'ユーザーを一時停止',
  suspend_user_reminder:
    'ユーザーを一時停止してよろしいですか？この操作を行うと、ユーザーはアプリにサインインできなくなり、現在のアクセストークンが期限切れになった後、新しいアクセストークンを取得できなくなります。さらに、このユーザーによって行われたすべての API リクエストは失敗します。',
  suspend_action: '一時停止',
  user_suspended: 'ユーザーが停止されました。',
  reactivate_user: 'ユーザーをリアクティブ化',
  reactivate_user_reminder:
    'このユーザーをリアクティブ化することを確認しますか？それにより、このユーザーのサインイン試行が許可されます。',
  reactivate_action: '活性化',
  user_reactivated: 'ユーザーが再活性化されました。',
  unlock_user: 'ユーザーのロックを解除',
  unlock_user_reminder:
    'このユーザーのロックを解除してもよろしいですか？サインインおよびセキュリティ検証の失敗によって発生したすべてのロックが解除されます。ユーザーの本人確認が完了し、不正なアクセス試行がないことを確認した場合にのみ、手動でロックを解除してください。',
  unlock_action: 'ロックを解除',
  user_unlocked: 'ユーザーのロックが解除されました。',
  roles: {
    name_column: 'ユーザー役割',
    description_column: '説明',
    assign_button: '役割を割り当てる',
    delete_description:
      'この操作により、このユーザーからこの役割が削除されます。役割自体はまだ存在しますが、このユーザーに関連付けられなくなります。',
    deleted: '役割 {{name}} はこのユーザーから正常に削除されました。',
    assign_title: '{{name}} に役割を割り当てる',
    assign_subtitle: '名前、説明、または役割 ID で検索して適切なユーザー役割を見つけます。',
    assign_role_field: '役割を割り当てる',
    role_search_placeholder: '役割名で検索',
    added_text: '{{value, number}} 追加しました',
    assigned_user_count: '{{value, number}} ユーザー',
    confirm_assign: '役割を割り当てる',
    role_assigned: '役割が正常に割り当てられました',
    search: 'ロール名、説明、または ID で検索',
    empty: '利用可能な役割はありません',
  },
  warning_no_sign_in_identifier:
    'ユーザーは、サインインに少なくとも 1 つの識別子（ユーザー名、メールアドレス、電話番号、またはソーシャル）を持っている必要があります。続行してよろしいですか？',
  personal_access_tokens: {
    title: '個人用アクセス トークン',
    title_other: '個人用アクセス トークン',
    title_short: 'トークン',
    empty: 'ユーザーは個人用アクセス トークンを持っていません。',
    create: '新しいトークンを作成',
    tip: '個人用アクセス トークン (PAT) を使用すると、ユーザーは資格情報やインタラクティブサインインを使用せずにアクセス トークンを発行できます。これは、プログラムでリソースにアクセスする必要がある CI/CD、スクリプト、またはアプリケーションに役立ちます。',
    value: '値',
    created_at: '作成日',
    expires_at: '有効期限',
    never: '期限切れなし',
    create_new_token: '新しいトークンを作成',
    delete_confirmation: 'この操作は取り消せません。本当にこのトークンを削除しますか？',
    expired: '期限切れ',
    expired_tooltip: 'このトークンは {{date}} に期限切れでした。',
    create_modal: {
      title: '個人用アクセス トークンを作成',
      expiration: '有効期限',
      expiration_description: 'トークンは {{date}} に期限切れになります。',
      expiration_description_never:
        'トークンは期限切れになりません。セキュリティを強化するために有効期限を設定することをお勧めします。',
      days: '{{count}} 日',
      days_other: '{{count}} 日',
      created: 'トークン {{name}} が正常に作成されました。',
    },
    edit_modal: {
      title: '個人用アクセス トークンを編集',
      edited: 'トークン {{name}} が正常に編集されました。',
    },
  },
  sessions: {
    title: 'セッション',
    description:
      'Logto 認可サーバーによって維持されるセッションを管理します。ここで Logto セッションを取り消すと、今後の認可リクエストでの自動同意が防止されます。',
    field_name: 'セッション',
    multiple_signed_in: 'このユーザーは複数のデバイスまたはブラウザにサインインしています。',
    not_found:
      'アクティブな Logto セッションが見つかりません。ユーザーは現在どのデバイスにもサインインしていません。',
    name_column: '名前',
    session_id_column: 'セッション ID',
    location_column: '場所',
    browser_on_os: '{{os}} 上の {{browser}}',
    user: 'ユーザー',
    applications: 'アプリケーション',
    signed_in_at: '最終サインイン',
    ip: 'IP',
    browser_name: 'ブラウザー名',
    os_name: 'OS 名',
    device_model: 'デバイスモデル',
    revoke_session: 'セッションを失効',
    revoke_session_confirmation: 'このセッションを削除すると、ユーザーは再認証が必要になります。',
  },
  third_party_apps: {
    title: 'サードパーティアプリ',
    description:
      'Logto を ID プロバイダーとして利用し、サードパーティアプリを認可します。このユーザーがアクセスを許可したアプリを表示して管理します。',
    field_name: '許可済みのサードパーティアプリ',
    multiple_authorized: 'このユーザーは複数のサードパーティアプリとサービスを許可しています。',
    not_authorized: 'このユーザーはまだサードパーティアプリやサービスを許可していません。',
    name_column: '名前',
    app_id_column: 'アプリ ID',
    access_created_at_column: 'アクセス作成日時',
    revoke_access_title: 'アクセスを取り消しますか？',
    revoke_access_description:
      'この操作により、すべてのデバイスでこのユーザーのアカウントに対するアプリのアクセスが取り消されます。アクセスを復元するには、ユーザーによる再認可が必要です。すでに発行されたアクセストークンは、有効期限が切れるまで有効なままの場合があります。',
    organizations: '許可済みの組織',
    show_more: 'さらに {{count}} 件を表示',
    show_less: '折りたたむ',
    revoke_organization_access: 'アクセスを取り消す',
    revoke_organization_access_title: '{{app}} の {{organization}} へのアクセスを取り消しますか？',
    revoke_organization_access_description:
      '{{user}} が {{app}} に許可した {{organization}} へのアクセスのみを取り消します。組織への所属や他の許可は変わりません。',
    revoke_all: 'すべてのアクセスを取り消す',
    revoke_all_title: '{{app}} のすべてのアクセスを取り消しますか？',
    revoke_all_description:
      'すべてのデバイスで {{app}} から {{user}} のアカウントへのアクセスを取り消し、このアプリに対するすべての組織の同意を削除します。{{user}} は再度許可する必要があります。',
    revoke_organizations_description:
      '{{user}} が {{app}} に対して保存したすべての組織の同意を削除します：{{organizations}}。',
    token_warning: '発行済みのアクセストークンは、有効期限まで使用できる場合があります。',
    revoke_organization_access_failed:
      '{{app}} の {{organization}} へのアクセスを取り消せませんでした。しばらくしてからもう一度お試しください。',
    clear_failed: '組織の同意を削除できなかったため、デバイスのアクセス許可は取り消していません。',
    grants_failed:
      '{{app}} のデバイスのアクセス許可を {{count}} 件取り消せませんでした。しばらくしてからもう一度お試しください。',
    grants_failed_other:
      '{{app}} のデバイスのアクセス許可を {{count}} 件取り消せませんでした。しばらくしてからもう一度お試しください。',
    cleanup_failed:
      '{{app}} のアクセス許可を取り消しましたが、セッション情報の削除が完了しませんでした。',
  },
  connections: {
    title: '接続',
    description:
      'ユーザーは、ソーシャルサインイン、エンタープライズ SSO、またはリソースアクセスのためにサードパーティアカウントをリンクします。',
    token_status_column: 'トークンの状態',
    token_status: {
      active: '有効',
      expired: '期限切れ',
      inactive: '無効',
      not_applicable: '該当なし',
      available: '利用可能',
      not_available: '利用不可',
    },
  },
};

export default Object.freeze(user_details);
