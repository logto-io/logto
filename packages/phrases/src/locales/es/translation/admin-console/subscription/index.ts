import quota_item from './quota-item.js';
import quota_table from './quota-table.js';
import usage from './usage.js';

const subscription = {
  comparison: {
    monthly_pricing: 'Precios mensuales',
    free: 'Gratis',
    pro: 'Pro',
    enterprise: 'Enterprise',
  },
  free_plan: 'Plan Gratuito',
  free_plan_description:
    'Para proyectos secundarios y pruebas iniciales de Logto. No se requiere tarjeta de crédito.',
  pro_plan: 'Plan Pro',
  pro_plan_description: 'Benefíciese sin preocupaciones con Logto para empresas.',
  enterprise: 'Plan Empresa',
  enterprise_description: 'Para grandes equipos y empresas con requisitos de nivel empresarial.',
  admin_plan: 'Plan de administrador',
  dev_plan: 'Plan de desarrollo',
  self_hosted_pro_plan: 'Plan Pro autoalojado',
  self_hosted_enterprise_plan: 'Plan Empresa autoalojado',
  current_plan: 'Plan Actual',
  current_plan_description:
    'Aquí está tu plan actual. Puedes ver fácilmente el uso de tu plan, revisar tu próxima factura y hacer cambios en tu plan según sea necesario.',
  plan_usage: 'Uso del plan',
  plan_cycle: 'Ciclo del plan: {{period}}. La renovación del uso se realiza en {{renewDate}}.',
  next_bill: 'Tu próxima factura',
  next_bill_hint: 'Para obtener más información sobre el cálculo, consulte este <a>artículo</a>.',
  next_bill_tip:
    'Los precios mostrados aquí son sin impuestos y pueden estar sujetos a un ligero retraso en las actualizaciones. El monto del impuesto se calculará en función de la información que proporciones y los requisitos regulatorios locales y se mostrará en tus facturas.',
  manage_payment: 'Gestionar el pago',
  overfill_quota_warning:
    'Ha alcanzado el límite de su cuota. Para evitar problemas, actualice el plan.',
  upgrade_pro: 'Actualizar a Pro',
  update_payment: 'Actualizar pago',
  payment_error:
    'Se ha detectado un problema de pago. No se puede procesar ${ {price, number}} para el ciclo anterior. Actualice el pago para evitar la suspensión del servicio Logto.',
  downgrade: 'Degradar',
  current: 'Actual',
  upgrade: 'Actualizar',
  quota_table,
  billing_history: {
    invoice_column: 'factura',
    status_column: 'estado',
    amount_column: 'monto',
    invoice_created_date_column: 'Fecha de creación de la factura',
    invoice_status: {
      void: 'Cancelada',
      paid: 'Pagada',
      open: 'Abierta',
      uncollectible: 'Vencida',
    },
  },
  quota_item,
  cancel_feedback_modal: {
    title: 'Lamentamos que se vaya',
    description:
      'Su suscripción ha sido cancelada. Sus comentarios nos ayudan a mejorar Logto. Leemos todas las respuestas.',
    before_cancel_title: 'Antes de cancelar',
    before_cancel_description:
      'Sus comentarios nos ayudan a mejorar Logto. Leemos todas las respuestas.',
    what_made_you_cancel: '¿Qué le llevó a cancelar?',
    how_to_reconsider: '¿Qué podríamos hacer para que lo reconsidere?',
  },
  downgrade_modal: {
    messaging_credits:
      'Su saldo de mensajería de {{balance}} no caduca. Podrá volver a usarlo cuando vuelva a Pro. El reembolso no es automático. Contacte con soporte para solicitarlo.',
    title: '¿Está seguro de que desea degradar?',
    description:
      'Si elige cambiar a <targetName/>, tenga en cuenta que ya no tendrá acceso a la cuota y las funciones que tenía anteriormente en <currentName/>.',
    before: 'Antes: <name/>',
    after: 'Después: <name/>',
    downgrade: 'Degradar',
  },
  not_eligible_modal: {
    downgrade_title: 'No es posible el cambio a un plan inferior',
    downgrade_description:
      'Asegúrese de cumplir con los siguientes criterios antes de cambiar al plan <name/>.',
    downgrade_help_tip: '¿Necesitas ayuda para cambiar de plan? <a>Contáctenos</a>.',
    upgrade_title: 'Recordatorio amistoso para nuestros apreciados early adopters',
    upgrade_description:
      'Actualmente estás usando más de lo permitido por <name />. Logto es ahora oficial e incluye características adaptadas a cada plan. Antes de considerar la actualización al <name />, asegúrate de cumplir con los siguientes criterios antes de hacer el upgrade.',
    upgrade_pro_tip: ' O considera actualizar al Plan Pro.',
    upgrade_help_tip: '¿Necesitas ayuda para cambiar de plan? <a>Contáctenos</a>.',
    a_maximum_of: 'Un máximo de <item/>',
  },
  billing_customer_modal: {
    title: 'Elige una cuenta de facturación',
    description:
      'Selecciona una cuenta de facturación existente o crea una nueva. Puedes cambiar los detalles de pago en la siguiente página.',
    account: 'Cuenta de facturación',
    new_account: 'Nueva cuenta de facturación',
    default_account: 'Predeterminado',
  },
  upgrade_success: 'Actualizado con éxito a <name/>',
  downgrade_success: 'Degradado con éxito a <name/>',
  subscription_check_pending:
    'Tu pago se ha procesado. Configurar tu suscripción está tardando más de lo habitual.',
  no_subscription: 'Sin suscripción',
  usage,
  token_usage_notification: {
    exceeded:
      'Has excedido el 100% de tu límite de cuota. Los usuarios ya no podrán iniciar sesión correctamente. Por favor, actualiza inmediatamente para evitar inconvenientes.',
    close_to_limit:
      'Casi alcanzas tu límite de uso de tokens. Logto dejará de otorgar tokens si tu uso excede el 100%. Por favor, actualiza el Plan Gratuito para evitar inconvenientes.',
    dev_plan_exceeded:
      'Este inquilino ha alcanzado el límite de tokens según la política de límite de entidad de Logto.',
  },
};

export default Object.freeze(subscription);
