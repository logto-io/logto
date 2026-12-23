const oidc_configs = {
  sessions_card_title: 'Logto セッション',
  sessions_card_description:
    'Logto 認可サーバーに保存されるセッションポリシーをカスタマイズします。ユーザーのグローバル認証状態を記録し、SSO を有効化してアプリ間でのサイレント再認証を可能にします。',
  session_max_ttl_in_days: 'セッションの最大有効期間（TTL、日）',
  session_max_ttl_in_days_tip:
    'セッション作成時点からの絶対的な有効期限です。アクティビティの有無にかかわらず、この固定期間が経過するとセッションは終了します。',
  cloud_private_key_rotation_notice:
    'Logto Cloud では、プライベートキーのローテーションは 4 時間の猶予期間後に有効になります。',
  conformance_card_title: 'OIDC 準拠',
  conformance_card_description:
    'ID トークンと userinfo レスポンスが OIDC 標準に厳密に準拠するかどうかを選択します。',
  updated_at_in_seconds: '`updated_at` を秒単位で返す',
  updated_at_in_seconds_description:
    'OIDC の要件に従い、`updated_at` を Unix エポックからの経過秒数で返します。この設定がオフの場合、Logto は従来のミリ秒形式を使用します。この設定の変更は、`updated_at` をマッピングしている SAML アプリにも影響します。',
  demo_apps_card_title: '組み込みデモアプリ',
  enable_demo_apps: 'デモアプリを有効にする',
  demo_apps_description:
    'ユーザーがライブプレビューでサインイン体験を試し、デバイス認可フローをテストできるようにします。オフにすると、両方のデモページとそれぞれの OIDC クライアントが無効になります。',
  demo_apps_disabled_tip: 'このテナントではデモアプリが無効になっています。',
  demo_apps_settings: '設定に移動',
  demo_apps_disabled: 'このテナントではデモアプリが無効なため、ライブプレビューを利用できません。',
};

export default Object.freeze(oidc_configs);
