const connector_details = {
  page_title: 'コネクターの詳細',
  back_to_connectors: 'コネクタに戻る',
  check_readme: 'READMEを確認する',
  settings: '一般設定',
  settings_description:
    'サードパーティプロバイダーを統合して、迅速なソーシャルサインインとソーシャルアカウントのリンクを行います',
  setting_description_with_token_storage_supported:
    'サードパーティプロバイダーを統合して、迅速なソーシャルサインイン、ソーシャルアカウントのリンク、APIアクセスを行います。',
  email_connector_settings_description:
    'メール配信プロバイダーと統合して、エンドユーザー向けにパスワードレスメール登録とサインインを有効にします。',
  email_sync: {
    label: 'メールアドレスの同期を無効にする',
    description:
      'オンにすると、プロバイダーから取得したメールアドレスをユーザープロフィールに同期しません。',
    tips: {
      'amazon-universal':
        'Amazon は email フィールドの確認状況を返しません。同期を無効にすると、アドレスは rawData にのみ残ります。',
      'azuread-universal':
        'Microsoft Graph は mail 属性の確認状況を返しません。ディレクトリ管理者は任意のアドレスを設定できます。同期を無効にすると、アドレスは rawData にのみ残ります。',
      'dingtalk-web':
        'DingTalk は email フィールドの確認状況を返しません。同期を無効にすると、アドレスは rawData にのみ残ります。',
      'facebook-universal':
        'Facebook は email フィールドの確認状況を返しません。同期を無効にすると、アドレスは rawData にのみ残ります。',
      'feishu-web':
        'Feishu は email フィールドの確認状況を返しません。このアドレスはテナント管理者が連絡先情報としてインポートしたものです。同期を無効にすると、アドレスは rawData にのみ残ります。',
      'naver-universal':
        'Naver は email フィールドの確認状況を返しません。ユーザーが外部のアドレスを設定できます。同期を無効にすると、アドレスは rawData にのみ残ります。',
      'wecom-universal':
        'WeCom は email フィールドの確認状況を返しません。管理者による操作や連絡先の同期でアドレスが変更されることがあります。同期を無効にすると、アドレスは rawData にのみ残ります。',
      oauth2:
        'OAuth 2.0 には、ユーザー情報エンドポイントから email にマッピングされたアドレスが確認済みかどうかを示す標準的な方法がありません。同期を無効にすると、アドレスは rawData にのみ残ります。',
      saml: 'SAML には、プロフィールマッピング（Profile Mapping）で email に割り当てた属性が確認済みかどうかを示す標準的な方法がありません。同期を無効にすると、このアドレスは同期対象のプロフィールから除外されます。',
    },
  },
  email_sync_warning:
    'メール同期がオンになっています。Logto はメールアドレスを基にアカウントを連携することがあります。プロバイダーがメールアドレスの所有者とユーザーが一致することを確認しているか、ご確認ください。',
  parameter_configuration: 'パラメーター設定',
  test_connection: 'テスト',
  save_error_empty_config: '設定を入力してください',
  send: '送信',
  send_error_invalid_format: '入力が無効です',
  edit_config_label: 'JSONを入力してください',
  test_email_sender: 'メールコネクタのテスト',
  test_sms_sender: 'SMS コネクタのテスト',
  test_email_placeholder: 'john.doe@example.com',
  test_sms_placeholder: '+1 555-123-4567',
  test_message_sent: 'テストメッセージが送信されました',
  test_sender_description:
    'Logto はテストのために「共通」テンプレートを使用しています。コネクタが正しく構成されている場合、メッセージを受信します。',
  options_change_email: 'メールコネクタの変更',
  options_change_sms: 'SMS コネクタの変更',
  connector_deleted: 'コネクタが正常に削除されました',
  type_email: 'メールコネクタ',
  type_sms: 'SMS コネクタ',
  type_social: 'ソーシャルコネクタ',
  in_used_social_deletion_description:
    'このコネクタはあなたのサインイン体験で使用されています。削除すると、サインイン体験設定のサインイン体験が削除されます。再追加する場合は再設定する必要があります。',
  in_used_passwordless_deletion_description:
    'この{{name}}はあなたのサインイン体験で使用されています。削除すると、競合が解決されるまでサインイン体験が正常に機能しません。再追加する場合は再設定する必要があります。',
  deletion_description:
    'このコネクタを削除します。元に戻すことはできず、再追加する場合は再設定する必要があります。',
  logto_email: {
    total_email_sent: '総送信数: {{value, number}}',
    total_email_sent_tip:
      'Logto はセキュアかつ安定した組み込みメールのために SendGrid を利用しています。完全に無料です。<a>詳細を見る</a>',
    hosted_email_usage: {
      daily: '日次 <value>{{usage, number}}</value> / {{limit, number}}',
      daily_unlimited: '日次 <value>{{usage, number}}</value>',
      monthly: '月次 <value>{{usage, number}}</value> / {{limit, number}}',
      monthly_unlimited: '月次 <value>{{usage, number}}</value>',
      tip: 'Free および Development プランには、組み込みメールサービスの日次および月次の上限が含まれます。',
      email: '組み込みメール',
      count_only: '現在、超過料金はかかりません',
      billing_starts: '{{date}} 以降に始まる最初の請求期間から超過料金が発生します。',
      rate: '超過分 1,000 通あたり {{rate}}',
      overage: '超過料金：{{cost}}',
      banner: {
        low_balance:
          'メールの無料枠が残りわずかです。使い切った後も送信を続けるには<wallet>チャージ</wallet>してください。',
        insufficient_balance:
          '組み込みメールの送信が停止しました。超過分の料金を支払うには<wallet>チャージ</wallet>してください。',
        spend_limit:
          '組み込みメールの送信が停止しました。<wallet>メールの 1 日の利用上限額を確認</wallet>してください。',
        approaching_both:
          'メールの無料枠が残りわずかです。使い切った後も送信を続けるには、<wallet>チャージしてメールの 1 日の利用上限額を引き上げてください</wallet>。',
        blocked_by_both:
          '組み込みメールの送信が停止しました。送信を再開するには、<wallet>チャージしてメールの 1 日の利用上限額を引き上げてください</wallet>。',
        approaching:
          'Logto の組み込みメールサービスの送信上限に近づいています。Logto の組み込みメールサービスを引き続き使用するには、<provider>独自のメールプロバイダーを接続</provider>するか、<upgrade>プランをアップグレード</upgrade>してください。',
        reached:
          'Logto の組み込みメールサービスの送信上限に達しました。サインインメールが中断される可能性があります。Logto の組み込みメールサービスを引き続き使用するには、<provider>独自のメールプロバイダーを接続</provider>するか、<upgrade>プランをアップグレード</upgrade>してください。',
      },
    },
    email_template_title: 'メールテンプレート',
    template_description:
      '組み込みのメールは、シームレスな認証メールの配信のためにデフォルトのテンプレートを使用します。設定は必要ありません。基本的なブランド情報をカスタマイズできます。',
    template_description_link_text: 'テンプレートを表示',
    description_action_text: 'テンプレートを表示',
    from_email_field: '送信元メールアドレス',
    sender_name_field: '送信元名',
    sender_name_tip:
      'メールの送信元名をカスタマイズします。空白の場合、「Verification」がデフォールト名として使用されます。',
    sender_name_placeholder: '送信元の名前を入力してください',
    company_information_field: '企業情報',
    company_information_description:
      'メールの下部に会社名、住所、郵便番号などを表示して、真正性を高めます。',
    company_information_placeholder: '会社の基本情報を入力してください',
    email_logo_field: 'メール ロゴ',
    email_logo_tip:
      'メールの上部にブランドロゴを表示します。ライトモードとダークモードの両方で同じ画像を使用します。',
    urls_not_allowed: 'URLは許可されません',
    test_notes: 'Logto はテストのために「共通」テンプレートを使用しています。',
  },
  google_one_tap: {
    title: 'Google ワンタップ',
    description:
      'Google ワンタップは、ユーザーがあなたのウェブサイトにサインインするための安全で簡単な方法です。',
    enable_google_one_tap: 'Google ワンタップを有効にする',
    enable_google_one_tap_description:
      'サインインエクスペリエンスでGoogle ワンタップを有効にします。ユーザーがデバイスにサインインしている場合、Google アカウントを使用してすぐにサインアップまたはサインインできます。',
    configure_google_one_tap: 'Google ワンタップを設定する',
    auto_select: '可能であれば資格情報を自動選択',
    close_on_tap_outside: '外側をクリック／タップした場合にプロンプトをキャンセル',
    itp_support: '<a>ITP ブラウザでアップグレードされたワンタップ UX</a> を有効にする',
  },
  sign_in_experience: {
    in_use: 'サインインに有効',
    not_in_use: 'サインインに無効',
  },
  email_logs: {
    title: 'メールログ',
    time: '時間',
    recipient: '宛先',
    recipient_placeholder: '受信者の完全なアドレスで検索',
    template_type: 'テンプレートタイプ',
    status: 'ステータス',
    status_sent: '送信済み',
    status_failed: '失敗',
    language_tag: '言語',
    provider_message_id: 'プロバイダーメッセージ ID',
    previous_page: '前へ',
    next_page: '次へ',
  },
};

export default Object.freeze(connector_details);
