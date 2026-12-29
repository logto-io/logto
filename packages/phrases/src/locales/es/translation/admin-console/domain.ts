const domain = {
  status: {
    connecting: 'Conectando...',
    in_use: 'En uso',
    failed_to_connect: 'Error de conexión',
  },
  update_endpoint_notice:
    'No olvide actualizar el dominio para el URI de devolución de llamada del conector social y el punto final de Logto en su aplicación si desea utilizar un dominio personalizado para las funciones.',
  error_hint:
    'Asegúrese de actualizar sus registros DNS. Continuaremos verificando cada {{value}} segundos.',
  custom: {
    custom_domain: 'Dominios personalizados',
    custom_domain_description:
      'Usa tu propio dominio para iniciar sesión. Si usas Cloudflare DNS, puedes dejar el proxy activado al añadir el registro CNAME.',
    custom_domain_field: 'Dominios personalizados',
    custom_domain_placeholder: 'auth.domain.com',
    add_custom_domain_field: 'Agregar un dominio personalizado',
    custom_domains_field: 'Dominios personalizados',
    add_domain: 'Agregar dominio',
    invalid_domain_format:
      'Por favor, proporcione una URL de dominio válida con un mínimo de tres partes, por ejemplo, "auth.domain.com".',
    verify_domain: 'Verificar dominio',
    enable_ssl: 'Habilitar SSL',
    checking_dns_tip:
      'Después de configurar los registros DNS, el proceso se ejecutará automáticamente y puede tardar hasta 24 horas. Puede dejar esta interfaz mientras se está ejecutando.',
    enable_ssl_tip:
      'Habilitar SSL se ejecutará automáticamente y puede tardar hasta 24 horas. Puede dejar esta interfaz mientras se está ejecutando.',
    generating_dns_records: 'Generando los registros DNS...',
    add_dns_records: 'Agregue estos registros DNS a su proveedor de DNS.',
    dns_table: {
      type_field: 'Tipo',
      name_field: 'Nombre',
      value_field: 'Valor',
    },
    deletion: {
      delete_domain: 'Eliminar dominio',
      reminder: 'Eliminar dominio personalizado',
      description: '¿Está seguro de que desea eliminar este dominio personalizado?',
      in_used_description:
        '¿Está seguro de que desea eliminar el dominio personalizado "{{domain}}"?',
      in_used_tip:
        'Si había configurado este dominio personalizado en su proveedor de conector social o punto final de aplicación antes, necesitará modificar la URI al dominio predeterminado de Logto "{{dominio}}" primero. Esto es necesario para que el botón de inicio de sesión social funcione correctamente.',
      deleted: '¡Dominio personalizado eliminado con éxito!',
    },
    config_custom_domain_description:
      'Configura dominios personalizados para habilitar las siguientes funciones: aplicaciones, conectores sociales y conectores empresariales.',
    verification_files: {
      title: 'Archivos de verificación de dominio',
      description:
        'Sirva pequeños archivos de texto o JSON desde este dominio personalizado para verificar la propiedad del dominio con servicios de terceros.',
      add: 'Agregar archivo de verificación',
      empty: 'No hay archivos de verificación configurados.',
      path: 'Ruta del archivo',
      content_type: 'Tipo de contenido',
      content_type_text: 'Texto sin formato',
      content_type_json: 'JSON',
      content: 'Contenido del archivo',
      content_placeholder: 'Pegue el contenido exacto del archivo de verificación',
      required: 'Este campo es obligatorio.',
      invalid_path:
        'Use un nombre de archivo con extensión en la raíz del dominio o una ruta bajo /.well-known/. Solo se admiten letras, números, puntos, guiones y guiones bajos.',
      duplicate_path: 'Ya existe un archivo de verificación con esta ruta.',
      content_too_long: 'El contenido del archivo no debe superar los 16.384 caracteres.',
      invalid_json: 'Introduzca contenido JSON válido.',
    },
  },
  default: {
    disabled: 'Desactivado',
    active_custom_domain_required:
      'Mantén al menos un dominio personalizado activo mientras el dominio predeterminado esté desactivado.',
    disable_title: '¿Desactivar el dominio predeterminado?',
    disable_notice:
      'Las solicitudes públicas a {{domain}} dejarán de funcionar. Actualiza primero los puntos de conexión del SDK, los emisores de tokens y las URL de devolución de llamada. Las claves de acceso registradas en este dominio no funcionarán en un dominio personalizado.',
    default_domain: 'Dominio predeterminado',
    default_domain_description:
      'Logto ofrece un dominio predeterminado preconfigurado, listo para usar sin ninguna configuración adicional. Este dominio predeterminado sirve como opción de respaldo incluso si habilitó un dominio personalizado.',
    default_domain_field: 'Dominio predeterminado de Logto',
  },
  custom_endpoint_note:
    'Puede personalizar el nombre de dominio de estos puntos finales según sea necesario. Elija "{{custom}}" o "{{default}}".',
  custom_social_callback_url_note:
    'Puede personalizar el nombre de dominio de esta URI para que coincida con el punto final de su aplicación. Elija "{{custom}}" o "{{default}}".',
  custom_acs_url_note:
    'Puede personalizar el nombre de dominio de esta URI para que coincida con la URL del servicio de consumidor de afirmaciones de su proveedor de identidad. Elija "{{custom}}" o "{{default}}".',
  switch_custom_domain_tip:
    'Cambie su dominio para ver el endpoint correspondiente. Agregue más dominios mediante <a>dominios personalizados</a>.',
  switch_saml_app_domain_tip:
    'Cambie su dominio para ver las URL correspondientes. En los protocolos SAML, las URL de metadatos pueden alojarse en cualquier dominio accesible. Sin embargo, el dominio seleccionado determina la URL del servicio SSO que los SP utilizan para redirigir a los usuarios finales para la autenticación, lo que afecta la experiencia de inicio de sesión y la visibilidad de la URL.',
  switch_saml_connector_domain_tip:
    'Cambie de dominio para ver las URL correspondientes. El dominio seleccionado determina su URL ACS y, por tanto, adónde se redirige a los usuarios tras el inicio de sesión SSO. Elija el dominio que coincida con el comportamiento de redirección esperado de su aplicación.',
};

export default Object.freeze(domain);
