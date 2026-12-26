const connectors = {
  page_title: 'コネクタ',
  title: 'コネクタ',
  subtitle: 'コネクタを設定して、パスワードレスおよびソーシャルサインイン体験を有効にします',
  create: 'ソーシャルコネクタを追加',
  config_sie_notice: 'コネクタを設定しました。<a>{{link}}</a>で設定を確認してください。',
  config_sie_link_text: 'サインイン体験',
  tab_email_sms: 'メールと SMS のコネクタ',
  tab_social: 'ソーシャルコネクタ',
  connector_name: 'コネクタ名',
  demo_tip:
    'このデモコネクタの許容される最大メッセージ数は 100 件に限定されており、本番環境での展開は推奨されません。',
  social_demo_tip:
    'このデモコネクタは実演目的にのみ使用するように設計されており、本番環境での展開は推奨されません。',
  connector_type: 'タイプ',
  placeholder_title: 'ソーシャルコネクタ',
  placeholder_description:
    'Logto は、標準プロトコルを使用して独自のソーシャルサインインコネクタを作成できるとともに、多くの一般的に使用されているソーシャルサインインコネクタを提供しています。',
  save_and_done: '保存して完了',
  sms: {
    setup:
      'Logto の組み込みサービスまたは外部プロバイダーを使用して、SMS で確認コードを送信します。<a>詳しく見る</a>',
    external_setup: 'SMS プロバイダーに接続して確認コードを送信します。<a>詳しく見る</a>',
    charge:
      'このテストでは実際に SMS を送信します。プロバイダーが送信リクエストを受け付けた時点でプリペイド残高から料金が引かれます。その後、配信に失敗した場合も料金は発生します。テストのコードは認証されないため、Twilio Verify の利用料は後で返金されます。',
    rate: '{{country}} · SMS 1 通あたり {{price}}',
    accepted: 'プロバイダーが受け付けました',
    test_success: '携帯電話でテスト SMS を確認してください。',
    test_rejected:
      'テスト SMS の送信が拒否されました。電話番号を確認するか、しばらくしてからもう一度お試しください。',
    paused: '1 日の上限が $0 のため、SMS の送信を一時停止しています。',
    limit:
      '本日の残り予算ではこの SMS の料金を支払えません。1 日の利用額は毎日 00:00 UTC にリセットされます。',
    balance: 'この SMS の料金を支払うにはプリペイド残高が不足しています。',
    disabled: '{{country}} への SMS 送信は有効になっていません。',
    unsaved: 'テスト SMS を送信する前に、{{country}} の変更を保存または破棄してください。',
    unsupported: '{{country}} への SMS 送信には対応していません。',
    plan: '組み込みの SMS サービスを利用するには Pro または Enterprise プランが必要です。',
    admin: 'この設定の変更はテナント管理者に依頼してください。',
    edit_limit: '上限を編集',
    enable: 'この国を有効にする',
    coverage: '対応国を表示',
    verification_limits:
      '認証コードの有効期間は {{duration}}、最大試行回数は {{attempts}} 回です。',
  },
  type: {
    email: 'メールコネクタ',
    sms: 'SMS コネクタ',
    social: 'ソーシャルコネクタ',
  },
  setup_title: {
    email: 'メールコネクタの設定',
    sms: 'SMS コネクタの設定',
    social: 'ソーシャルコネクタを追加',
  },
  guide: {
    subtitle: 'コネクタの設定手順',
    general_setting: '全般設定',
    parameter_configuration: 'パラメータ設定',
    test_connection: '接続テスト',
    name: 'ソーシャルサインインボタンの名前',
    name_placeholder: 'ソーシャルサインインボタンの名前を入力',
    name_tip:
      'コネクタボタンの名前は「{{name}}で続ける」で表示されます。名前が長くなりすぎないように注意してください。',
    connector_logo: 'コネクタロゴ',
    connector_logo_tip: 'ロゴはコネクタサインインボタンに表示されます。',
    target: 'Identity Provider の名前',
    target_placeholder: 'コネクタ Identity Provider の名前を入力',
    target_tip: '「IdP 名」として、ソーシャル ID を識別するための一意の識別子文字列を指定します。',
    target_tip_standard:
      '「IdP 名」として、ソーシャル ID を識別するための一意の識別子文字列を指定します。この設定は、コネクタが作成された後に変更できません。',
    target_tooltip:
      'Logto のソーシャルコネクタでの「IdP 名」とは、ソーシャル ID の「ソース」を指します。「IdP 名」は、Platform ごとに一意でなければならず、同じ名前は許可されません。「IdP 名」は一度作成されたコネクタで変更することはできません。<a>詳細を見る</a>',
    target_conflict:
      '入力された IdP 名は、既存の<span>name</span>コネクタと一致します。同じ IdP 名を使用すると、ユーザーが 2 つの異なるコネクタを通じて同じアカウントにアクセスする予期しないサインイン動作が発生する可能性があります。',
    target_conflict_line2:
      '以前のユーザーが再登録せずにサインインできるように、同じ Identity Provider を持つ現在のコネクタを削除し、新しいコネクタを "IdP 名" と同じで作成する場合は、前のユーザーが再登録せずにサインインできるように、同じ Identity Provider を持つ現在のコネクタを削除し、新しいコネクタを "IdP 名" で作成してください。',
    target_conflict_line3:
      '別の Identity Provider に接続する場合は、「IdP 名」を変更して続行してください。',
    config: '構成 JSON を入力してください',
    sync_profile: 'プロファイル情報の同期',
    sync_profile_only_at_sign_up: 'サインアップ時にのみ同期する',
    sync_profile_each_sign_in: 'サインインごとに同期する',
    sync_profile_tip:
      '基本プロファイル（ユーザーの名前やアバターなど）をソーシャルプロバイダから同期します。',
    skip_mfa: {
      title: 'MFA をスキップ',
      description:
        'このコネクターで通常の MFA 検証と登録をスキップします。ユーザーまたは組織に明示的に設定された要件、アダプティブ MFA、アプリが要求する MFA は引き続き適用されます。',
    },
    enable_token_storage: {
      title: '持続的な API アクセスのためにトークンを保存',
      description:
        'アクセス トークンとリフレッシュ トークンをシークレット ボールトに保存します。繰り返されるユーザーの同意なしに自動化された API コールを許可します。例: 持続的な承認で AI エージェントに Google カレンダーにイベントを追加させる。<a>サードパーティの API を呼び出す方法</a>',
    },
    callback_uri: 'リダイレクト URI（コールバック URI）',
    callback_uri_description:
      'リダイレクト URI は、ソーシャル認可の後にユーザーがリダイレクトされる場所です。表示されているすべての URI を IdP の設定に追加してください。',
    callback_uri_custom_domain_description:
      'Logto で複数の<a>カスタムドメイン</a>を使用する場合は、すべての対応するコールバック URI を IdP に追加し、各ドメインでソーシャルログインが機能するようにしてください。\n\nLogto の既定ドメイン (*.logto.app) は常に有効です。そのドメインでのログインもサポートしたい場合にのみ含めてください。',
    acs_url: 'アサーションコンシューマーサービス URL',
  },
  platform: {
    universal: 'ユニバーサル',
    web: 'Web',
    native: 'ネイティブ',
  },
  add_multi_platform:
    'は複数のプラットフォームをサポートしています。続行するプラットフォームを選択してください。',
  drawer_title: 'コネクターガイド',
  drawer_subtitle: 'インテグレーションの手順に従ってください',
  unknown: '不明なコネクタ',
  standard_connectors: '標準コネクタ',
  create_form: {
    third_party_connectors:
      'サードパーティ プロバイダーを統合して、迅速なソーシャル サインイン、ソーシャル アカウントのリンク、および API アクセスを提供します。<a>詳細はこちら</a>',
    email_connector_upsell: {
      title: 'Logto 組み込みメールサービス',
      description:
        '設定不要ですぐにメールを配信できます。認証コードやマジックリンクをそのまま送信できます。',
    },
    standard_connectors: 'または標準プロトコルでソーシャルコネクタをカスタマイズできます。',
  },
};

export default Object.freeze(connectors);
