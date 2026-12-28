const users = {
  page_title: 'ユーザー管理',
  title: 'ユーザー管理',
  subtitle:
    'ユーザーのアイデンティティを管理する、ユーザーの作成、情報の編集、ユーザーログの表示、パスワードのリセットおよびユーザーの削除を含む。',
  create: 'ユーザーを追加する',
  create_subtitle: '少なくとも1つの以下のフィールドを提供してください。',
  error_missing_identifier:
    'ユーザーを作成するには、少なくとも1つの識別子を指定する必要があります。',
  user_name: 'ユーザー名',
  application_name: 'アプリケーションから',
  latest_sign_in: '最新のサインイン',
  create_form_username: 'ユーザー名',
  create_form_password: 'パスワード',
  create_form_name: 'フルネーム',
  placeholder_name: '山田 太郎',
  placeholder_email: 'taroyamada@example.com',
  placeholder_username: 'user123',
  placeholder_phone: '+81 3-1234-5678',
  unnamed: '名前がありません',
  search: '名前、メール、電話、またはユーザー名で検索',
  check_user_detail: 'ユーザー詳細を確認する',
  placeholder_title: 'ユーザー管理',
  placeholder_description:
    '各ユーザーには、基本データ、ソーシャルアイデンティティ、およびカスタムデータが含まれるプロフィールがあります。',
  dev_tenant_data_retention_notice:
    '開発テナントでは、90 日以上経過したユーザーアカウントは自動的に削除されます。<a>詳細はこちら</a>',
  retention: {
    unlinked_notice:
      '開発テナントでは、作成から 90 日を超えたユーザーアカウントは自動的に削除されます。このテナントを Pro または Enterprise テナントと連携してから、保持するテストユーザーを選択してください。<a>詳細はこちら</a>',
    linked_notice:
      'この開発テナントでは、保持対象を除き、作成から 90 日を超えたアカウントを Logto Cloud が自動的に削除します。<a>詳細はこちら</a>',
    retained: '保持中',
    counter: '{{limit}} 人中 {{total}} 人を保持中',
    retain: 'ユーザーを保持',
    stop: '保持を停止',
    stop_title: '{{name}} の保持を停止しますか？',
    stop_warning:
      '次回の定期クリーンアップ時に作成から 90 日を超えている場合、Logto Cloud はこのアカウントを削除します。',
    limit_reached: '上限の {{limit}} 人に達しました。先に別のユーザーの保持を停止してください。',
    saved: 'ユーザーを保持対象に追加しました。',
    stopped: 'ユーザーの保持を停止しました。',
    unlinked: 'このテナントは本番テナントとのリンクが解除されています。',
  },
};

export default Object.freeze(users);
