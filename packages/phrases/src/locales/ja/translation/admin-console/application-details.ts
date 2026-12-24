import concurrent_device_limit from './concurrent-device-limit.js';

const application_details = {
  page_title: 'アプリケーションの詳細',
  back_to_applications: 'アプリケーションに戻る',
  check_guide: 'ガイドを確認',
  settings: '設定',
  settings_description:
    '「アプリケーション」とは、ユーザー情報にアクセスしたり利用者に代わって操作したりできる登録済みのソフトウェアやサービスを指します。アプリケーションは、Logto に誰が何を要求しているのかを認識させ、サインインと権限の処理を担います。認証に必要な項目を入力してください。',
  integration: '統合',
  integration_description:
    "Deploy with Logto secure workers, powered by Cloudflare's edge network for top-tier performance and 0ms cold starts worldwide.",
  service_configuration: 'サービス構成',
  service_configuration_description: 'サービスで必要な構成を完了します。',
  session: 'セッション',
  endpoints_and_credentials: 'エンドポイントと資格情報',
  endpoints_and_credentials_description:
    '次のエンドポイントと資格情報を使用して、アプリケーションで OIDC 接続を設定します。',
  refresh_token_settings: 'リフレッシュトークン',
  refresh_token_settings_description:
    'このアプリケーションのリフレッシュトークン規則を管理します。',
  provider_token_access: {
    token_storage: 'トークンの保存',
    storage_unavailable: '利用不可',
    title: 'プロバイダーのトークンへのアクセス',
    description:
      'このアプリがユーザーのアクセストークンを取得できるソーシャルコネクターを選択してください。ユーザーが Logto からサインアウトした後も、アプリは Secret Vault に保存されたトークンを使って、ユーザーに代わってプロバイダーの API を呼び出せます。',
    setup_guide: 'プロバイダーのトークンへのアクセスを設定する',
    empty: 'まず、トークンの保存に対応したソーシャルコネクターを追加してください。',
    confirm_grant:
      '{{app}} が、コネクター {{connector}} で連携しているすべてのユーザーの保存済みアクセストークンを取得できるようにしますか？',
    confirm_revoke:
      '{{app}} がコネクター {{connector}} 経由でアクセストークンを取得できないようにしますか？ 取得済みのトークンは、有効期限が切れるかプロバイダーが失効させるまで有効な場合があります。',
  },
  machine_logs: 'マシンログ',
  application_name: 'アプリケーション名',
  application_name_placeholder: '私のアプリ',
  description: '説明',
  description_placeholder: 'アプリケーションの説明を入力してください',
  config_endpoint: 'OpenID プロバイダ構成エンドポイント',
  issuer_endpoint: '発行者エンドポイント',
  jwks_uri: 'JWKS URI',
  authorization_endpoint: '認可エンドポイント',
  authorization_endpoint_tip:
    '認証と認可を実行するエンドポイントです。OpenID Connect の<a>認証</a>に使用されます。',
  show_endpoint_details: 'エンドポイントの詳細を表示',
  hide_endpoint_details: 'エンドポイントの詳細を非表示',
  logto_endpoint: 'Logto エンドポイント',
  application_id: 'アプリ ID',
  application_id_tip:
    '通常 Logto によって生成される一意のアプリケーション識別子です。OpenID Connect では「<a>client_id</a>」とも呼ばれます。',
  application_secret: 'アプリのシークレット',
  application_secret_other: 'アプリのシークレット',
  redirect_uri: 'リダイレクト URI',
  redirect_uris: 'リダイレクト URI',
  redirect_uri_placeholder: 'https://your.website.com/app',
  redirect_uri_placeholder_native: 'io.logto://callback',
  redirect_uri_tip:
    'ユーザーがサインイン（成功した場合も失敗した場合も）した後にリダイレクトされる URI です。詳細については、OpenID Connect の<a>AuthRequest</a>を参照してください。',
  mixed_redirect_uri_warning:
    'アプリケーションの種類は少なくとも一つのリダイレクト URI と互換性がありません。これは最善のプラクティスに従っておらず、リダイレクト URI を一貫性のあるものにすることを強くお勧めします。',
  wildcard_redirect_uri_warning:
    'ワイルドカードリダイレクト URI は標準 OIDC ではなく、攻撃対象領域を広げる可能性があります。慎重に使用し、可能な限り正確なリダイレクト URI を使用してください。',
  post_sign_out_redirect_uri: 'サインアウト後のリダイレクト URI',
  post_sign_out_redirect_uris: 'サインアウト後のリダイレクト URI',
  post_sign_out_redirect_uri_placeholder: 'https://your.website.com/home',
  post_sign_out_redirect_uri_tip:
    'ユーザーのサインアウト後にリダイレクトされる URI です（オプション）。一部のアプリケーションタイプでは実質的な効果がない可能性があります。',
  cors_allowed_origins: 'CORS 許可されたオリジン',
  cors_allowed_origins_placeholder: 'https://your.website.com',
  cors_allowed_origins_tip:
    'デフォルトでは、リダイレクト URI のすべてのオリジンが許可されます。通常、このフィールドでは何も行動を必要としません。これについての詳細情報は<a>MDN doc</a>を参照してください。',
  token_endpoint: 'トークンエンドポイント',
  user_info_endpoint: 'ユーザー情報エンドポイント',
  enable_admin_access: '管理者アクセスを有効にする',
  enable_admin_access_label:
    '管理 API へのアクセスを有効または無効にします。有効にすると、アクセストークンを使用してこのアプリケーションを代表して管理 API を呼び出すことができます。',
  always_issue_refresh_token: '常に Refresh Token を発行する',
  always_issue_refresh_token_label:
    'この設定を有効にすると、Logto は、認証要求に「prompt = consent」が提示されたかどうかにかかわらず、常に Refresh Token を発行することができます。ただし、OpenID Connect と互換性がないため、必要でない限りこのプラクティスは推奨されず、問題が発生する可能性があります。',
  refresh_token_ttl: 'リフレッシュトークンの有効期限（日単位）',
  refresh_token_ttl_tip:
    'リフレッシュトークンが期限切れになるまでの期間です。トークンリクエストは、リフレッシュトークンの TTL をこの値に延長します。',
  grant_ttl: 'グラントの有効期限（TTL・日単位）',
  grant_ttl_tip:
    'リフレッシュトークンのローテーションが有効な場合でも、このアプリケーションに対するユーザー認可グラントが有効であり続ける最大期間です。新規グラントにのみ適用され、期間を短縮しても既存のグラントは短縮・失効しません。リフレッシュトークンの実質的な有効期間は、グラント TTL、リフレッシュトークン TTL、セッション紐付け、または明示的な失効のうち最初に到達する条件で制限されます。ブラウザに有効な OIDC セッションが存在する間、グラント TTL は定期的な対話型再認証を強制しません。',
  grant_ttl_greater_than_refresh_token_ttl_spa:
    'シングルページアプリケーションでは、リフレッシュトークンのローテーションによって有効期限は延長されないため、リフレッシュトークンは引き続きリフレッシュトークン TTL の経過後に期限切れとなります。',
  grant_ttl_greater_than_refresh_token_ttl_no_rotation:
    'リフレッシュトークンのローテーションが無効な場合、リフレッシュトークンは更新されず、引き続きリフレッシュトークン TTL の経過後に期限切れとなります。',
  grant_ttl_less_than_refresh_token_ttl:
    'グラントの期限切れ後はリフレッシュトークンを使用できないため、実質的なリフレッシュトークンの有効期間はグラント TTL が上限となります。',
  rotate_refresh_token: 'Refresh Token を切り替える',
  rotate_refresh_token_label:
    '有効にすると、Logto は、元の TTL の 70％ が経過したときまたは特定の条件が満たされた場合、トークン要求で新しい Refresh Token を発行します。<a>詳細を見る</a>',
  rotate_refresh_token_label_for_public_clients:
    '有効にすると、Logto は各トークンリクエストに対して新しいリフレッシュトークンを発行します。<a>詳細を見る</a>',
  backchannel_logout: 'バックチャネルログアウト',
  backchannel_logout_description:
    'OpenID Connect バックチャネルログアウトエンドポイントを構成し、このアプリケーションにセッションが必要かどうかを設定します。',
  backchannel_logout_uri: 'バックチャネルログアウト URI',
  backchannel_logout_uri_session_required: 'セッションが必要ですか？',
  backchannel_logout_uri_session_required_description:
    '有効にすると、RP は、`sid` （セッション ID）クレームをログアウトトークンに含めて、`backchannel_logout_uri` が使用されるときに RP セッションが OP と一致するように要求します。',
  token_exchange: 'トークン交換',
  token_exchange_description: 'このアプリケーションのトークン交換設定を管理します。',
  allow_token_exchange: 'トークン交換を許可',
  allow_token_exchange_description:
    'このアプリケーションがトークン交換リクエストを開始できるようにします。これは <impersonationLink>ユーザーなりすまし</impersonationLink> と <patLink>個人用アクセストークン</patLink> に必要です。',
  allow_token_exchange_public_client_warning:
    'パブリッククライアント（シングルページアプリ／ネイティブアプリ）でトークン交換を有効にすることは推奨されません。パブリッククライアントは資格情報を安全に保存できないため、アプリケーションがトークンなりすましのリスクにさらされる可能性があります。',
  device_flow_tag: 'デバイスフロー',
  device_flow_notification:
    'このアプリは入力制限のあるデバイスやヘッドレスアプリ（テレビ、CLIなど）向けに OAuth 2.0 Device Authorization Flow を有効にしています。ユーザーはデバイスコードの入力または QR コードのスキャンにより、別のデバイスでログインを完了します。<a>詳細はこちら</a>',
  device_flow_try_demo: 'デモを試す',
  delete_description:
    'この操作は元に戻すことはできません。アプリケーション名「<span>{{name}}</span>」を入力して確認してください。',
  enter_your_application_name: 'アプリケーション名を入力してください',
  application_deleted: 'アプリケーション{{name}}が正常に削除されました',
  redirect_uri_required: 'リダイレクト URI を少なくとも 1 つ入力する必要があります',
  app_domain_description_1:
    'Logto によって提供される {{domain}} を使用して、ドメインを自由に利用できます。これは永久に有効です。',
  app_domain_description_2:
    'Logto によって提供される <domain>{{domain}}</domain> を自由に利用できます。これは永久に有効です。',
  custom_rules: 'カスタム認証ルール',
  custom_rules_placeholder: '^/(admin|privacy)/.+',
  custom_rules_description:
    '認証が必要なルートのために正規表現でルールを設定します。デフォルトとして、このフィールドが空の場合、サイト全体が保護されます。',
  authentication_routes: '認証ルート',
  custom_rules_tip:
    "以下のようなケースがあります：<ol><li>認証で '/admin' と '/privacy' ルートのみを保護する: ^/(admin|privacy)/.*</li><li>JPG 画像を認証から除外する: ^(?!.*\\.jpg$).*$</li></ol>",
  authentication_routes_description:
    '指定されたルートを使用して認証ボタンをリダイレクトします。注意：これらのルートは置き換えることはできません。',
  protect_origin_server: 'オリジンサーバーを保護する',
  protect_origin_server_description:
    'オリジンサーバーへの直接アクセスを保護してください。詳細については、ガイドを参照してください。<a>詳細な手順</a>',
  third_party_settings_description:
    'OIDC / OAuth 2.0 を使用して Logto をアイデンティティプロバイダ（IdP）として、サードパーティアプリケーションと統合し、ユーザー承認のための同意画面を提供します。',
  session_duration: 'セッション期間（日単位）',
  try_it: 'お試しください',
  no_organization_placeholder: '組織が見つかりません。<a>組織に行く</a>',
  field_custom_data: 'カスタムデータ',
  field_custom_data_tip:
    '事前定義されたアプリケーションプロパティにリストされていない追加のカスタムアプリケーション情報。例えば、ビジネス固有の設定と構成。',
  custom_data_invalid: 'カスタムデータは有効な JSON オブジェクトである必要があります',
  access_control: {
    name: 'ルール',
    title: 'アクセス制御',
    description: 'アプリレベルのアクセス制御ルールをカスタマイズします。',
    enable: 'アプリレベルのアクセス制御を有効化',
    enable_description:
      'きめ細かなアクセス制御を有効にして、このアプリケーションにアクセスできるユーザーを制限します。無効の場合、システム内の登録済みユーザー全員がアクセスできます。',
    enable_without_rules_notice:
      'アクセス制御を有効にする前に、少なくとも 1 つのアクセスルールを追加してください。',
    load_error: 'アクセス制御ルールの読み込みに失敗しました。',
    custom_allow_rules: 'カスタム許可ルール',
    custom_allow_rules_description:
      '特定の属性を持つユーザーが自動的にアクセスできるようにルールを作成します。有効にするには少なくとも 1 つのルールが必要です。',
    rules: 'アクセスルール',
    add_rules: 'ルールを追加',
    rules_description:
      'ユーザーはいずれかの設定済みルールに一致すると、このアプリにアクセスできます。',
    empty_rules_description: 'まだルールが設定されていません。',
    delete_rule_confirmation: 'このルールを削除してもよろしいですか？',
    rule_table_rules: 'ルール',
    rule_table_description: '説明',
    rule_table_users: 'ユーザー',
    rule_table_members: 'メンバー',
    rule_table_user_id: 'ユーザー ID',
    rule_count: '{{count}} 件のルール',
    rule_count_other: '{{count}} 件のルール',
    rule_users: 'ユーザー',
    rule_users_description: '特定のユーザーがこのアプリにアクセスできます。',
    rule_roles: 'ロール',
    rule_user_roles: 'ユーザーロール',
    rule_user_roles_description:
      '選択したユーザーロールに割り当てられたユーザーがこのアプリにアクセスできます。',
    rule_organizations: '組織',
    rule_organizations_description:
      '選択した組織の現在および将来のすべてのメンバーがこのアプリにアクセスできます。',
    rule_organization_roles: '組織ロール',
    rule_organization_roles_description:
      '選択した組織内で選択した組織ロールを持つメンバーがこのアプリにアクセスできます。',
  },
  branding: {
    name: 'ブランディング',
    description:
      'アプリレベルのサインインエクスペリエンスに使用するアプリのロゴとブランドカラーをカスタマイズします。',
    description_third_party:
      'アプリケーションの同意画面に表示される名前とロゴをカスタマイズします。',
    app_logo: 'アプリのロゴ',
    app_level_sie: 'アプリレベルのサインインエクスペリエンス',
    app_level_sie_switch:
      'アプリレベルのサインインエクスペリエンスを有効にし、アプリ固有のブランディングを設定します。無効にすると、全体的なサインインエクスペリエンスが使用されます。',
    app_level_sie_switch_with_terms:
      'アプリレベルのサインインエクスペリエンスを有効にして、このアプリのブランディングと規約をカスタマイズします。無効にすると、全体的なサインインエクスペリエンスが使用されます。',
    app_level_sie_no_overrides:
      '保存するには、以下の設定を少なくとも1つカスタマイズしてください。全体的なサインインエクスペリエンスを使用するには、このスイッチをオフにしてください。',
    more_info: '詳細',
    more_info_description: 'Consent 画面上でアプリケーションに関する追加情報を提供します。',
    display_name: '表示名',
    application_logo: 'アプリケーションのロゴ',
    application_logo_dark: 'アプリケーションのロゴ（ダーク）',
    brand_color: 'ブランドカラー',
    brand_color_dark: 'ブランドカラー（ダーク）',
    terms_of_use_url: 'アプリケーション利用規約 URL',
    privacy_policy_url: 'アプリケーションプライバシーポリシー URL',
    terms_and_privacy: '利用規約とプライバシー',
    terms_and_privacy_description:
      'このアプリの利用規約とプライバシーポリシーのリンクをカスタマイズします。空のままにすると、全体のサインインエクスペリエンス設定が使用されます。',
    use_omni_agree_to_terms_policy: '全体のサインインエクスペリエンス設定を使用',
    agree_to_terms_policy_description:
      'このポリシーは、このアプリのサインインまたは登録ページが表示された場合にのみ適用されます。既存のセッションがあるユーザーは、再度同意を求められずにサインインできる場合があります。',
  },
  permissions: {
    name: '権限',
    description:
      'ユーザーが特定のデータタイプにアクセスするためにサードパーティアプリケーションに対して承認される必要がある権限を選択します。',
    user_permissions: '個人ユーザーデータ',
    organization_permissions: '組織アクセス',
    table_name: '権限を許可',
    field_name: '権限',
    field_description: '同意画面に表示',
    delete_text: '権限を削除',
    permission_delete_confirm:
      'この操作は、ユーザーの特定のデータタイプに対するユーザー認証を要求するアプリケーションに許可された権限を撤回し、続行してもよろしいですか？',
    permissions_assignment_description:
      'ユーザーが特定のデータタイプにアクセスするためにサードパーティアプリケーションが要求している権限を選択します。',
    user_profile: 'ユーザーデータ',
    api_permissions: 'API 権限',
    organization: '組織権限',
    user_permissions_assignment_form_title: 'ユーザープロファイル権限を追加',
    organization_permissions_assignment_form_title: '組織権限を追加',
    api_resource_permissions_assignment_form_title: 'API リソース権限を追加',
    user_data_permission_description_tips:
      '個人ユーザーデータ権限の説明を「サインイン体験 > コンテンツ > 言語管理」を介して変更できます',
    permission_description_tips:
      'Logto がサードパーティアプリケーションの認証プロバイダ（IdP）として使用され、ユーザーに承認を要求される場合、この説明が同意画面に表示されます。',
    user_title: 'ユーザー',
    user_description:
      '特定のユーザーデータにアクセスするためにサードパーティアプリケーションが要求する権限を選択します。',
    grant_user_level_permissions: 'ユーザーデータの権限を付与する',
    organization_title: '組織',
    organization_description:
      '特定の組織データにアクセスするためにサードパーティアプリケーションが要求する権限を選択します。',
    grant_organization_level_permissions: '組織データの権限を付与する',
    oidc_title: 'OIDC',
    oidc_description:
      '主要な OIDC 権限はアプリに自動的に設定されます。これらのスコープは認証に必須であり、ユーザーの同意画面には表示されません。',
    default_oidc_permissions: '既定の OIDC 権限',
    permission_column: '権限',
    guide_column: 'ガイド',
    openid_permission: 'openid',
    openid_permission_guide:
      "OAuth リソースへのアクセスでは任意です。\nOIDC 認証では必須です。ID トークンへのアクセスを許可し、'userinfo_endpoint' にアクセスできるようにします。",
    offline_access_permission: 'offline_access',
    offline_access_permission_guide:
      '任意。長期アクセスやバックグラウンド処理のためのリフレッシュトークンを取得します。',
  },
  roles: {
    assign_button: 'マシン間の役割を割り当てる',
    delete_description:
      'この操作は、このマシン対マシンアプリからこの役割を削除します。役割自体はまだ存在しますが、もはやマシン対マシンアプリに関連付けられていません。',
    deleted: '{{name}} がこのマシン対マシンアプリから正常に削除されました。',
    assign_title: '{{name}}にマシン間の役割を割り当てる',
    assign_subtitle:
      'マシン間アプリが関連するAPIリソースにアクセスするには、マシン間ロールが必要です。複数のロールが割り当てられている場合、アプリはすべてのロールの権限を合わせたアクセス権を受け取ります。',
    assign_role_field: 'マシン間の役割を割り当てる',
    role_search_placeholder: '役割名で検索',
    added_text: '{{value, number}} 件追加',
    assigned_app_count: '{{value, number}} 個のアプリケーション',
    confirm_assign: 'マシン間の役割を割り当てる',
    role_assigned: '役割の割り当てに成功しました。',
    search: '役割名、説明、または ID で検索',
    empty: '利用可能な役割はありません',
  },
  secrets: {
    value: '値',
    empty: 'アプリケーションにはシークレットがありません。',
    created_at: '作成日',
    expires_at: '有効期限',
    never: 'なし',
    create_new_secret: '新しいシークレットを作成',
    delete_confirmation:
      'この操作は元に戻せません。本当にこのシークレットを削除してもよろしいですか？',
    deleted: 'シークレットは正常に削除されました。',
    activated: 'シークレットは正常にアクティブ化されました。',
    deactivated: 'シークレットは正常に非アクティブ化されました。',
    legacy_secret: 'レガシーシークレット',
    expired: '期限切れ',
    expired_tooltip: 'このシークレットは {{date}} に期限切れになりました。',
    create_modal: {
      title: 'アプリケーションシークレットを作成',
      expiration: '有効期限',
      expiration_description: 'シークレットは{{date}}に期限切れになります。',
      expiration_description_never:
        'シークレットは期限切れになりません。セキュリティを強化するため、有効期限を設定することをお勧めします。',
      days: '{{count}} 日',
      days_other: '{{count}} 日間',
      years: '{{count}} 年',
      years_other: '{{count}} 年間',
      created: 'シークレット {{name}} が正常に作成されました。',
    },
    edit_modal: {
      title: 'アプリケーションシークレットを編集',
      edited: 'シークレット {{name}} が正常に編集されました。',
    },
  },
  saml_idp_config: {
    title: 'SAML IdP メタデータ',
    description: '次のメタデータと証明書を使用して、アプリケーションで SAML IdP を構成します。',
    metadata_url_label: 'IdP メタデータ URL',
    single_sign_on_service_url_label: 'シングルサインオンサービス URL',
    idp_entity_id_label: 'IdP エンティティ ID',
  },
  saml_idp_certificates: {
    title: 'SAML 署名証明書',
    expires_at: '有効期限',
    finger_print: 'フィンガープリント',
    status: '状態',
    active: 'アクティブ',
    inactive: '非アクティブ',
  },
  saml_idp_name_id_format: {
    title: 'Name ID フォーマット',
    description: 'SAML IdP の Name ID フォーマットを選択します。',
    persistent: '永続的',
    persistent_description: 'Logto ユーザー ID を Name ID として使用',
    transient: '一時的',
    transient_description: '一回限りのユーザー ID を Name ID として使用',
    unspecified: '未指定',
    unspecified_description: 'Logto ユーザー ID を Name ID として使用',
    email_address: 'メールアドレス',
    email_address_description: 'メールアドレスを Name ID として使用',
  },
  saml_idp_authentication: {
    always_force_authn: '常に認証を強制する',
    always_force_authn_description:
      'すでに Logto セッションを持っていても、このアプリケーションにアクセスするたびにユーザーに再びサインインを要求します。',
    always_force_authn_tip:
      '有効にすると、Logto はユーザーにこのアプリケーションのために再度サインインするように求めます。無効にすると、サービスプロバイダーが ForceAuthn で新規認証を要求しない限り、既存の Logto セッションが再利用されます。',
  },
  saml_encryption_config: {
    encrypt_assertion: 'SAML アサーションを暗号化',
    encrypt_assertion_description:
      'このオプションを有効にすると、SAML アサーションが暗号化されます。',
    encrypt_then_sign: '暗号化してから署名',
    encrypt_then_sign_description:
      'このオプションを有効にすると、SAML アサーションが暗号化されてから署名されます。それ以外の場合、SAML アサーションは署名されてから暗号化されます。',
    certificate: '証明書',
    certificate_tooltip:
      'サービスプロバイダから取得した x509 証明書をコピーして貼り付け、SAML アサーションを暗号化します。',
    certificate_placeholder:
      '-----BEGIN CERTIFICATE-----\nMIICYDCCAcmgAwIBA...\n-----END CERTIFICATE-----\n',
    certificate_missing_error: '証明書が必要です。',
    certificate_invalid_format_error:
      '無効な証明書フォーマットが検出されました。証明書のフォーマットを確認してもう一度試してください。',
  },
  saml_app_attribute_mapping: {
    name: '属性マッピング',
    title: '基本属性マッピング',
    description:
      'Logto からアプリケーションにユーザープロファイルを同期するために属性マッピングを追加します。',
    col_logto_claims: 'Logto の値',
    col_sp_claims: 'アプリケーションの値名',
    add_button: '別のものを追加',
    static_attributes_title: '静的属性',
    static_attributes_description:
      'アプリケーションが必要とする定数値など、すべての SAML アサーションで送信される固定属性を追加します。',
  },
  concurrent_device_limit,
};

export default Object.freeze(application_details);
