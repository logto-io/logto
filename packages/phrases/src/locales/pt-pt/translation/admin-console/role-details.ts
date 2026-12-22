const role_details = {
  back_to_roles: 'Voltar para Funções',
  identifier: 'Identificador',
  delete_description:
    'Ao fazê-lo, serão removidas as permissões associadas a esta função dos utilizadores afetados e eliminado o mapeamento entre funções, utilizadores e permissões.',
  m2m_delete_description:
    'Ao eliminar esta função, a mesma será removida de todas as aplicações entre máquinas. As aplicações mantêm as permissões concedidas por outras funções.',
  role_deleted: '{{name}} foi eliminada com sucesso.',
  general_tab: 'Geral',
  users_tab: 'Utilizadores',
  m2m_apps_tab: 'Aplicações de máquina para máquina',
  permissions_tab: 'Permissões',
  settings: 'Definições',
  settings_description:
    'As funções são um agrupamento de permissões que podem ser atribuídas aos utilizadores. Elas também proporcionam uma forma de agregar permissões definidas para diferentes APIs, tornando mais eficiente adicionar, remover ou ajustar permissões comparativamente à sua atribuição individual a utilizadores.',
  field_name: 'Nome',
  field_description: 'Descrição',
  field_is_default: 'Função predefinida',
  field_is_default_description:
    'Defina esta função como uma função predefinida para novos utilizadores. Podem ser definidas várias funções predefinidas. Isto também afetará as funções predefinidas para utilizadores criados através da API de Gestão.',
  type_m2m_role_tag: 'Função de máquina para máquina',
  type_user_role_tag: 'Função de utilizador',
  m2m_role_notification:
    'Atribua esta função de máquina para máquina a uma aplicação de máquina para máquina para conceder acesso aos recursos de API relativos. <a>Crie primeiro uma aplicação de máquina para máquina</a> se ainda não o fez.',
  permission: {
    assign_button: 'Atribuir Permissões',
    assign_title: 'Atribuir permissões',
    assign_subtitle:
      'Atribua permissões a esta função. A função irá obter as permissões adicionadas e os utilizadores com esta função herdarão essas permissões.',
    assign_m2m_subtitle:
      'Atribua permissões a esta função máquina a máquina. As aplicações atribuídas a várias funções recebem as permissões combinadas de todas elas.',
    assign_form_field: 'Atribuir permissões',
    added_text: '{{count, number}} permissão adicionada',
    added_text_other: '{{count, number}} permissões adicionadas',
    api_permission_count: '{{count, number}} permissão',
    api_permission_count_other: '{{count, number}} permissões',
    confirm_assign: 'Atribuir Permissões',
    permission_assigned: 'As permissões selecionadas foram atribuídas com sucesso a esta função',
    deletion_description:
      'Se esta permissão for removida, o utilizador afetado com esta função perderá o acesso concedido por esta permissão.',
    m2m_deletion_description:
      'Se esta permissão for removida, esta função deixará de a conceder às aplicações entre máquinas atribuídas. As aplicações que recebem esta permissão de outra função mantê-la-ão.',
    permission_deleted: 'A permissão "{{name}}" foi removida com sucesso desta função',
    empty: 'Nenhuma permissão disponível',
    management_api_full_access_group: 'Acesso total',
    management_api_read_only_group: 'Só de leitura',
    management_api_write_group: 'Escrita',
    management_api_other_group: 'Outros',
    select_all_read_only_scopes: 'Selecionar todos os âmbitos só de leitura',
    deselect_all_read_only_scopes: 'Desmarcar todos os âmbitos só de leitura',
  },
  users: {
    assign_button: 'Atribuir Utilizadores',
    name_column: 'Utilizador',
    app_column: 'Aplicação',
    latest_sign_in_column: 'Última sessão iniciada',
    delete_description:
      'Permanecerá no seu conjunto de utilizadores, mas perderá a autorização para esta função.',
    deleted: '{{name}} foi removido com sucesso desta função',
    assign_title: 'Atribuir utilizadores a {{name}}',
    assign_subtitle:
      'Encontre utilizadores apropriados pesquisando por nome, e-mail, telefone ou ID de utilizador.',
    assign_field: 'Atribuir utilizadores',
    confirm_assign: 'Atribuir utilizadores',
    assigned_toast_text: 'Os utilizadores selecionados foram atribuídos com sucesso a esta função',
    empty: 'Nenhum utilizador disponível',
  },
  applications: {
    assign_button: 'Atribuir aplicações de máquina para máquina',
    name_column: 'Aplicação',
    app_column: 'Aplicação de máquina para máquina',
    description_column: 'Descrição',
    delete_description:
      'Permanecerá no seu conjunto de aplicações, mas perderá a autorização para esta função.',
    deleted: '{{name}} foi removido com sucesso desta função',
    assign_title: 'Atribuir aplicações de máquina para máquina a {{name}}',
    assign_subtitle:
      'Encontre aplicações máquina a máquina adequadas pesquisando por nome, descrição ou ID da aplicação. As aplicações atribuídas a várias funções recebem as permissões combinadas de todas elas.',
    assign_field: 'Atribuir aplicações de máquina para máquina',
    confirm_assign: 'Atribuir aplicações de máquina para máquina',
    assigned_toast_text: 'As aplicações selecionadas foram atribuídas com sucesso a esta função',
    empty: 'Nenhuma aplicação disponível',
  },
};

export default Object.freeze(role_details);
