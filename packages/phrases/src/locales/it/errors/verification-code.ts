const verification_code = {
  phone_email_empty: "Entrambi il telefono e l'e-mail sono vuoti.",
  phone_number_not_allowed:
    'Questo numero di telefono non è autorizzato a ricevere codici di verifica.',
  not_found: 'Codice di verifica non trovato. Si prega di inviare il codice di verifica per primo.',
  phone_mismatch:
    'Telefono non corrispondente. Si prega di richiedere un nuovo codice di verifica.',
  email_mismatch: 'Email non corrispondente. Si prega di richiedere un nuovo codice di verifica.',
  code_mismatch: 'Codice di verifica non valido.',
  expired: 'Il codice di verifica è scaduto. Si prega di richiedere un nuovo codice di verifica.',
  exceed_max_try:
    'Superata la limitazione dei tentativi di codice di verifica. Si prega di richiedere un nuovo codice di verifica.',
  provider_unavailable:
    'Impossibile controllare il codice di verifica in questo momento. Si prega di riprovare o di richiedere un nuovo codice di verifica.',
};

export default Object.freeze(verification_code);
