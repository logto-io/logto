const user = {
  id_already_in_use: 'Este ID de usuário já está em uso.',
  username_already_in_use: 'Este nome de usuário já está em uso.',
  username_starts_with_number: 'Nome de usuário não pode começar com um número.',
  username_invalid_charset_hard: 'Nome de usuário só pode conter letras, números e underscores.',
  username_too_short: 'Nome de usuário é muito curto.',
  username_too_long: 'Nome de usuário é muito longo.',
  username_uppercase_not_allowed: 'Nome de usuário não pode conter letras maiúsculas.',
  username_lowercase_not_allowed: 'Nome de usuário não pode conter letras minúsculas.',
  username_numbers_not_allowed: 'Nome de usuário não pode conter números.',
  username_underscore_not_allowed: 'Nome de usuário não pode conter underscores.',
  email_already_in_use: 'Este e-mail está associado a uma conta existente.',
  phone_already_in_use: 'Este número de telefone está associado a uma conta existente.',
  invalid_email: 'Endereço de e-mail inválido.',
  invalid_phone: 'Número de telefone inválido.',
  email_not_exist: 'O endereço de e-mail ainda não foi registrado.',
  phone_not_exist: 'O número de telefone ainda não foi registrado.',
  identity_not_exist: 'A conta social ainda não foi registrada.',
  sso_identity_not_exist: 'A conta corporate SSO ainda não foi registrada.',
  identity_already_in_use: 'A conta social foi associada a uma conta existente.',
  social_account_exists_in_profile: 'A conta social já está associada ao seu perfil.',
  social_provider_already_linked:
    'Outra conta deste provedor já está associada. Entre com essa conta ou use outro método.',
  cannot_delete_self: 'Você não pode excluir a si mesmo.',
  sign_up_method_not_enabled: 'Este método de inscrição não está ativado',
  sign_in_method_not_enabled: 'Este método de login não está habilitado.',
  same_password: 'A nova senha não pode ser igual à senha antiga.',
  password_required_in_profile: 'Você precisa definir uma senha antes de entrar.',
  new_password_required_in_profile: 'Você precisa definir uma nova senha.',
  password_exists_in_profile: 'A senha já existe em seu perfil.',
  username_required_in_profile: 'Você precisa definir um nome de usuário antes de entrar.',
  username_exists_in_profile: 'O nome de usuário já existe em seu perfil.',
  email_required_in_profile: 'Você precisa adicionar um endereço de e-mail antes de fazer login.',
  email_exists_in_profile: 'Seu perfil já foi associado a um endereço de e-mail.',
  phone_required_in_profile: 'Você precisa adicionar um número de telefone antes de fazer login.',
  phone_exists_in_profile: 'Seu perfil já foi associado a um número de telefone.',
  email_or_phone_required_in_profile:
    'Você precisa adicionar um endereço de e-mail ou número de telefone antes de fazer login.',
  suspended: 'Esta conta está suspensa.',
  user_not_exist: 'O usuário com {{ identifier }} não existe',
  missing_profile: 'Você precisa fornecer informações adicionais antes de fazer login.',
  role_exists: 'O id da função {{roleId}} já foi adicionado a este usuário',
  invalid_role_type:
    'Tipo de função inválido, não é possível atribuir uma função máquina a usuário.',
  suggest_mfa: 'Para maior segurança da conta, recomendamos que você vincule MFA à sua conta.',
  missing_mfa: 'Você precisa vincular MFA adicional antes de fazer login.',
  totp_already_in_use: 'TOTP já está em uso.',
  backup_code_already_in_use: 'O código de backup já está em uso.',
  email_mfa_already_in_use: 'A MFA por código de verificação de e-mail já está em uso.',
  phone_mfa_already_in_use: 'A MFA por código de verificação por SMS já está em uso.',
  email_mfa_requires_primary_email:
    'O usuário precisa de um e-mail principal para usar a MFA por código de verificação de e-mail.',
  phone_mfa_requires_primary_phone:
    'O usuário precisa de um número de telefone principal para usar a MFA por código de verificação por SMS.',
  password_algorithm_required: 'Algoritmo de senha é necessário.',
  password_and_digest: 'Você não pode definir tanto senha de texto simples quanto digest de senha.',
  personal_access_token_name_exists: 'O nome do token de acesso pessoal já existe.',
  personal_access_token_limit_exceeded:
    'Você pode ter no máximo {{limit}} tokens de acesso pessoal ativos.',
  personal_access_token_invalid_expiration:
    'A data de expiração deve estar no futuro e não pode ultrapassar {{maxDays}} dias a partir de agora.',
  totp_secret_invalid: 'Segredo TOTP fornecido é inválido.',
  wrong_backup_code_format: 'Formato do código de backup é inválido.',
  username_required:
    'Nome de usuário é um identificador obrigatório, você não pode defini-lo como nulo.',
  email_or_phone_required:
    'Endereço de e-mail ou número de telefone é um identificador obrigatório, pelo menos um é necessário.',
  last_sign_in_method_required:
    'Você precisa manter pelo menos um método de login disponível na sua conta.',
  email_required:
    'Endereço de e-mail é um identificador obrigatório, você não pode defini-lo como nulo.',
  phone_required:
    'Número de telefone é um identificador obrigatório, você não pode defini-lo como nulo.',
  enterprise_sso_identity_not_exists:
    'O usuário não tem uma identidade empresarial vinculada ao ID do conector SSO especificado: {{ ssoConnectorId }}.',
  identity_not_exists_in_current_user:
    'A identidade especificada não existe na conta do usuário atual. Por favor, vincule a identidade antes de prosseguir.',
  passkey_preferred: 'Crie uma passkey para simplificar seu processo de login.',
  retention_requires_dev_tenant: 'Você só pode manter usuários em um inquilino de desenvolvimento.',
  retention_limit_exceeded:
    'Você pode manter até {{limit}} usuários por inquilino de desenvolvimento.',
};

export default Object.freeze(user);
