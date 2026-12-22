const role_details = {
  back_to_roles: 'ロールに戻る',
  identifier: '識別子',
  delete_description:
    'これを行うと、このロールに関連付けられた許可が影響を受けるユーザーから削除され、ロール、ユーザー、および許可のマッピングが削除されます。',
  m2m_delete_description:
    'このロールを削除すると、すべてのマシン対マシンアプリからこのロールの割り当てが解除されます。アプリは他のロールから付与された権限を引き続き保持します。',
  role_deleted: '{{name}} は正常に削除されました。',
  general_tab: '一般',
  users_tab: 'ユーザー',
  m2m_apps_tab: '機械対機械のアプリ',
  permissions_tab: '許可',
  settings: '設定',
  settings_description:
    'ロールは、ユーザーに割り当てることができる許可のグループ化です。また、異なるAPIに対して定義された許可を集約する方法を提供し、ユーザーに個別に割り当てるよりも許可を追加、削除、または調整するのに効率的です。',
  field_name: '名前',
  field_description: '説明',
  field_is_default: 'デフォルトロール',
  field_is_default_description:
    '新規ユーザーに対してこのロールをデフォルトロールとして設定します。複数のデフォルトロールを設定できます。これは、管理APIを介して作成されたユーザーのデフォルトロールにも影響します。',
  type_m2m_role_tag: 'マシン間ロール',
  type_user_role_tag: 'ユーザーロール',
  m2m_role_notification:
    'この機械間ロールを機械間アプリに割り当てて、関連するAPIリソースへのアクセスを許可します。<a>まだ作成していない場合は、まず機械間アプリを作成してください。</a>',
  permission: {
    assign_button: '許可を割り当てる',
    assign_title: '許可の割り当て',
    assign_subtitle:
      'このロールに許可を割り当てます。ロールに追加された許可がこのロールを持つユーザーにも適用されます。',
    assign_m2m_subtitle:
      'このマシン間ロールに権限を割り当てます。複数のロールが割り当てられたアプリケーションは、すべてのロールの権限を合わせたアクセス権を受け取ります。',
    assign_form_field: '許可を割り当てる',
    added_text: '{{count, number}} 個の許可が追加されました',
    added_text_other: '{{count, number}} 個の許可が追加されました',
    api_permission_count: '{{count, number}} 個の許可',
    api_permission_count_other: '{{count, number}} 個の許可',
    confirm_assign: '許可を割り当てる',
    permission_assigned: '選択した許可はこのロールに正常に割り当てられました。',
    deletion_description:
      'この許可が削除されると、このロールに属するユーザーが失ったアクセス権に影響を受けます。',
    m2m_deletion_description:
      'この権限を削除すると、このロールは割り当てられたマシン対マシンアプリにこの権限を付与しなくなります。別のロールからこの権限を付与されているアプリは引き続き保持します。',
    permission_deleted: '許可 "{{name}}" がこのロールから正常に削除されました。',
    empty: '利用可能な許可はありません。',
    management_api_full_access_group: 'フルアクセス',
    management_api_read_only_group: '読み取り専用',
    management_api_write_group: '書き込み',
    management_api_other_group: 'その他',
    select_all_read_only_scopes: 'すべての読み取り専用スコープを選択',
    deselect_all_read_only_scopes: 'すべての読み取り専用スコープの選択を解除',
  },
  users: {
    assign_button: 'ユーザーを割り当てる',
    name_column: 'ユーザー',
    app_column: 'アプリ',
    latest_sign_in_column: '最新サインイン',
    delete_description: 'ユーザープールには残りますが、このロールからのアクセス権は削除されます。',
    deleted: '{{name}} はこのロールから正常に削除されました。',
    assign_title: '{{name}} にユーザーを割り当てる',
    assign_subtitle:
      '名前、メール、電話番号、またはユーザーIDで検索して適切なユーザーを見つけます。',
    assign_field: 'ユーザーを割り当てる',
    confirm_assign: 'ユーザーを割り当てる',
    assigned_toast_text: '選択したユーザーがこのロールに正常に割り当てられました。',
    empty: '利用可能なユーザーはありません。',
  },
  applications: {
    assign_button: 'マシン間アプリを割り当てる',
    name_column: 'アプリケーション',
    app_column: 'マシン間アプリ',
    description_column: '説明',
    delete_description:
      'アプリケーションプールには残りますが、このロールからのアクセス権は削除されます。',
    deleted: '{{name}} はこのロールから正常に削除されました。',
    assign_title: '{{name}} にマシン間アプリを割り当てる',
    assign_subtitle:
      '名前、説明、アプリIDで検索して適切なマシン間アプリを見つけます。複数のロールが割り当てられたアプリケーションは、すべてのロールの権限を合わせたアクセス権を受け取ります。',
    assign_field: 'マシン間アプリを割り当てる',
    confirm_assign: 'マシン間アプリを割り当てる',
    assigned_toast_text: '選択したアプリケーションがこのロールに正常に割り当てられました。',
    empty: '利用可能なアプリケーションはありません。',
  },
};

export default Object.freeze(role_details);
