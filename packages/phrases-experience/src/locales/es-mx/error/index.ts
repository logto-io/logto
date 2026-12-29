import password_rejected from './password-rejected.js';

const error = {
  general_required: `{{types, list(type: disjunction;)}} es requerido`,
  general_invalid: `El/La {{types, list(type: disjunction;)}} no es válido`,
  invalid_min_max_input: 'El valor de entrada debe estar entre {{minValue}} y {{maxValue}}',
  invalid_min_max_length:
    'La longitud del valor de entrada debe estar entre {{minLength}} y {{maxLength}}',
  username_required: 'Se requiere un nombre de usuario',
  password_required: 'Se requiere una contraseña',
  username_exists: 'El nombre de usuario ya existe',
  username_should_not_start_with_number: 'El nombre de usuario no debe comenzar con un número',
  username_invalid_charset:
    'El nombre de usuario solo debe contener letras, números o guiones bajos.',
  username_too_short: 'El nombre de usuario debe tener al menos {{min}} caracteres.',
  username_too_long: 'El nombre de usuario debe tener como máximo {{max}} caracteres.',
  username_uppercase_not_allowed: 'No se permiten letras mayúsculas en los nombres de usuario.',
  username_lowercase_not_allowed: 'No se permiten letras minúsculas en los nombres de usuario.',
  username_numbers_not_allowed: 'No se permiten números en los nombres de usuario.',
  username_underscore_not_allowed: 'No se permiten guiones bajos en los nombres de usuario.',
  invalid_email: 'El correo electrónico no es válido',
  invalid_phone: 'El número de teléfono no es válido',
  phone_number_not_allowed:
    'Este número de teléfono no tiene permiso para recibir códigos de verificación.',
  passwords_do_not_match: 'Las contraseñas no coinciden. Por favor intente de nuevo',
  invalid_passcode: 'El código de verificación no es válido.',
  device_code_required: 'Se requiere el código.',
  invalid_device_code: 'El código del dispositivo no es válido.',
  device_flow_aborted: 'La solicitud de inicio de sesión fue interrumpida.',
  invalid_connector_auth: 'La autorización no es válida',
  invalid_connector_request: 'Los datos del conector no son válidos',
  unknown: 'Error desconocido. Por favor intente de nuevo más tarde.',
  invalid_session: 'No se encontró la sesión. Por favor regrese e inicie sesión nuevamente.',
  timeout: 'Tiempo de espera de solicitud agotado. Por favor intente de nuevo más tarde.',
  password_rejected,
  sso_not_enabled:
    'El inicio de sesión único no está habilitado para esta cuenta de correo electrónico.',
  invalid_link: 'Enlace no válido',
  invalid_link_description: 'Tu token de un solo uso puede haber expirado o ya no ser válido.',
  captcha_verification_failed: 'Error al verificar el captcha.',
  send_verification_code_failed:
    'No se pudo enviar el código de verificación. Inténtalo de nuevo más tarde.',
  send_verification_code_failed_use_password:
    'No se pudo enviar el código de verificación. Inicia sesión con tu contraseña en su lugar.',
  terms_acceptance_required: 'Se requiere aceptar los términos',
  terms_acceptance_required_description:
    'Debes aceptar los términos para continuar. Por favor, inténtalo de nuevo.',
  something_went_wrong: 'Algo salió mal',
  account_suspended: 'Cuenta suspendida',
  account_suspended_description:
    'Esta cuenta ha sido suspendida. Ponte en contacto con el administrador para obtener ayuda.',
  access_denied: 'Acceso denegado',
  application_access_denied:
    'No tiene permiso para acceder a esta aplicación.\nPor favor, contacte a su administrador para obtener ayuda.',
  feature_not_enabled:
    'No tiene permiso para acceder a esta función. Por favor, contacte a su administrador para obtener ayuda.',
  wallet_not_found:
    'No se detectó ninguna cartera de Ethereum. Instala una extensión de cartera en el navegador e inténtalo de nuevo.',
  wallet_not_supported:
    'El inicio de sesión con cartera solo es compatible con un navegador que tenga instalada una extensión de cartera.',
  wallet_request_rejected: 'Se rechazó la solicitud de la cartera. Inténtalo de nuevo.',
  wallet_unsupported_chain:
    'Tu cartera está conectada a una red no compatible. Cambia de red e inténtalo de nuevo.',
  wallet_signature_invalid:
    'La firma de la cartera no es válida o ha caducado. Inténtalo de nuevo.',
  organization_access_denied: 'Acceso a la organización denegado',
  organization_membership_required:
    'No eres miembro de esta organización.\nComunícate con tu administrador o cambia a otra cuenta.',
};

export default Object.freeze(error);
