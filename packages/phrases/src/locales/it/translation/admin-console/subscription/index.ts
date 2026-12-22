import quota_item from './quota-item.js';
import quota_table from './quota-table.js';
import usage from './usage.js';

const subscription = {
  comparison: {
    monthly_pricing: 'Prezzi mensili',
    free: 'Gratis',
    pro: 'Pro',
    enterprise: 'Enterprise',
  },
  free_plan: 'Piano gratuito',
  free_plan_description:
    'Per progetti secondari e prove iniziali di Logto. Nessuna carta di credito.',
  pro_plan: 'Piano Pro',
  pro_plan_description: 'Per aziende che beneficiano di Logto senza preoccupazioni.',
  enterprise: 'Piano Azienda',
  enterprise_description: 'Per grandi team e aziende con requisiti di livello aziendale.',
  admin_plan: 'Piano amministratore',
  dev_plan: 'Piano di sviluppo',
  self_hosted_pro_plan: 'Piano Pro self-hosted',
  self_hosted_enterprise_plan: 'Piano Azienda self-hosted',
  current_plan: 'Piano attuale',
  current_plan_description:
    "Ecco il tuo piano attuale. Puoi facilmente visualizzare l'utilizzo del tuo piano, controllare la tua prossima fattura e apportare modifiche al piano, se necessario.",
  plan_usage: 'Utilizzo del piano',
  plan_cycle: "Ciclo del piano: {{period}}. L'utilizzo si rinnova il {{renewDate}}.",
  next_bill: 'La tua prossima fattura',
  next_bill_hint: 'Per saperne di più sul calcolo, consulta questo <a>articolo</a>.',
  next_bill_tip:
    "I prezzi visualizzati qui sono al netto delle tasse e possono essere soggetti a un leggero ritardo negli aggiornamenti. L'importo fiscale sarà calcolato in base alle informazioni fornite e ai requisiti normativi locali, e sarà mostrato nelle tue fatture.",
  manage_payment: 'Gestisci pagamento',
  overfill_quota_warning:
    "Hai raggiunto il limite del tuo contingente. Per evitare eventuali problemi, esegui l'upgrade del piano.",
  upgrade_pro: "Esegui l'upgrade a Pro",
  update_payment: 'Aggiorna pagamento',
  payment_error:
    'Rilevato un problema di pagamento. Impossibile elaborare ${{price, number}} per il ciclo precedente. Aggiorna il pagamento per evitare la sospensione del servizio Logto.',
  downgrade: 'Degrado',
  current: 'Attuale',
  upgrade: 'Aggiornamento',
  quota_table,
  billing_history: {
    invoice_column: 'Fatture',
    status_column: 'Stato',
    amount_column: 'Importo',
    invoice_created_date_column: 'Data di creazione fattura',
    invoice_status: {
      void: 'Annullata',
      paid: 'Pagata',
      open: 'Aperta',
      uncollectible: 'Scaduta',
    },
  },
  quota_item,
  cancel_feedback_modal: {
    title: 'Ci dispiace vederti andare via',
    description:
      'Il tuo abbonamento è stato annullato. Il tuo feedback ci aiuta a migliorare Logto. Leggiamo ogni risposta.',
    before_cancel_title: 'Prima di annullare',
    before_cancel_description:
      'Il tuo feedback ci aiuta a migliorare Logto. Leggiamo ogni risposta.',
    what_made_you_cancel: 'Cosa ti ha spinto ad annullare?',
    how_to_reconsider: 'Cosa potremmo fare per farti riconsiderare?',
  },
  downgrade_modal: {
    messaging_credits:
      'Il tuo credito di messaggistica di {{balance}} non scade. Potrai usarlo di nuovo quando tornerai a Pro. Il rimborso non è automatico. Contatta l’assistenza per richiederlo.',
    title: 'Sei sicuro di voler effettuare il degrado?',
    description:
      'Se scegli di passare a <targetName/>, tieni presente che non avrai più accesso al contingente e alle funzionalità che erano presenti in <currentName/>.',
    before: 'Prima: <name/>',
    after: 'Dopo: <name />',
    downgrade: 'Degrado',
  },
  not_eligible_modal: {
    downgrade_title: 'Non sei idoneo per il degrado',
    downgrade_description:
      'Assicurati di soddisfare i seguenti criteri prima di eseguire il degrado al piano <name/>.',
    downgrade_help_tip: 'Hai bisogno di aiuto per il degrado? <a>Contattaci</a>.',
    upgrade_title: 'Promemoria amichevole per i nostri apprezzati early adopter',
    upgrade_description:
      "Attualmente stai utilizzando più di quanto consentito da <name />. Logto è ora ufficiale, con funzionalità personalizzate per ciascun piano. Prima di considerare l'aggiornamento al <name />, assicurati di soddisfare i seguenti criteri prima dell'aggiornamento.",
    upgrade_pro_tip: " Oppure valuta l'aggiornamento al Piano Pro.",
    upgrade_help_tip: "Hai bisogno di aiuto per l'aggiornamento? <a>Contattaci</a>.",
    a_maximum_of: 'Un massimo di <item/>',
  },
  billing_customer_modal: {
    title: 'Scegli un account di fatturazione',
    description:
      'Seleziona un account di fatturazione esistente o creane uno nuovo. Puoi modificare i dettagli del pagamento nella pagina successiva.',
    account: 'Account di fatturazione',
    new_account: 'Nuovo account di fatturazione',
    default_account: 'Predefinito',
  },
  upgrade_success: 'Aggiornamento effettuato con successo a <name/>',
  downgrade_success: 'Degrado effettuato con successo a <name/>',
  subscription_check_pending:
    'Il tuo pagamento è andato a buon fine. La configurazione del tuo abbonamento sta richiedendo più tempo del solito.',
  no_subscription: 'Nessuna sottoscrizione',
  usage,
  token_usage_notification: {
    exceeded:
      'Hai superato il 100% del limite del tuo contingente. Gli utenti non potranno più accedere correttamente. Si prega di aggiornare immediatamente per evitare inconvenienti.',
    close_to_limit:
      'Stai quasi raggiungendo il limite di utilizzo del tuo token. Logto smetterà di concedere token se il tuo utilizzo supera il 100%. Si prega di aggiornare il piano gratuito per evitare inconvenienti.',
    dev_plan_exceeded:
      'Questo tenant ha raggiunto il limite di token per la politica del limite di entità di Logto.',
  },
};

export default Object.freeze(subscription);
