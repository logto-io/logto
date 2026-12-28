const mfa = {
  totp: 'Jednokratni kod iz aplikacije za autentifikaciju',
  webauthn: 'Pristupni ključ',
  backup_code: 'Rezervni kod',
  email_verification_code: 'Verifikacioni kod putem e-maila',
  phone_verification_code: 'Verifikacioni kod putem SMS-a',
  link_totp_description: 'Npr. Google Authenticator i slično',
  link_webauthn_description: 'Povežite svoj uređaj ili USB hardver',
  link_backup_code_description: 'Generišite rezervni kod',
  link_email_verification_code_description: 'Povežite svoju e-mail adresu',
  link_email_2fa_description: 'Povežite svoju e-mail adresu za verifikaciju u dva koraka',
  link_phone_verification_code_description: 'Povežite svoj broj telefona',
  link_phone_2fa_description: 'Povežite svoj broj telefona za verifikaciju u dva koraka',
  verify_totp_description: 'Unesite jednokratni kod iz aplikacije',
  verify_webauthn_description: 'Potvrdite svoj uređaj ili USB hardver',
  verify_backup_code_description: 'Nalijepite rezervni kod koji ste sačuvali',
  verify_email_verification_code_description: 'Unesite kod poslat na vaš e-mail',
  verify_phone_verification_code_description: 'Unesite kod poslat na vaš telefon',
  send_to_email: 'Pošalji na {{identifier}}',
  send_to_phone: 'Pošalji na {{identifier}}',
  onboarding: 'Uključite verifikaciju u dva koraka',
  onboarding_description:
    'Zaštitite svoj nalog verifikacijom u dva koraka. Izaberite jedan ili više načina za potvrdu identiteta prilikom prijave.',
  enable_mfa: 'Omogući verifikaciju u dva koraka',
  add_mfa_factors: 'Dodajte verifikaciju u dva koraka',
  add_mfa_description:
    'Verifikacija u dva koraka je omogućena. Izaberite drugi način verifikacije za sigurnu prijavu.',
  add_another_mfa_factor: 'Dodajte još jednu verifikaciju u dva koraka',
  add_another_mfa_description:
    'Izaberite još jedan način za potvrdu svog identiteta prilikom prijave.',
  verify_mfa_factors: 'Verifikacija u dva koraka',
  verify_mfa_description:
    'Verifikacija u dva koraka je omogućena za ovaj nalog. Izaberite drugi način za potvrdu svog identiteta.',
  add_authenticator_app: 'Dodajte aplikaciju za autentifikaciju',
  replace_authenticator_app: 'Zamijenite aplikaciju za autentifikaciju',
  step: 'Korak {{step, number}}: {{content}}',
  scan_qr_code: 'Skenirajte ovaj QR kod',
  scan_qr_code_description:
    'Skenirajte sljedeći QR kod aplikacijom za autentifikaciju, kao što su Google Authenticator, Duo Mobile, Authy i slične.',
  qr_code_not_available: 'Ne možete da skenirate QR kod?',
  copy_and_paste_key: 'Kopirajte i nalijepite ključ',
  copy_and_paste_key_description:
    'Kopirajte i nalijepite sljedeći ključ u aplikaciju za autentifikaciju, kao što su Google Authenticator, Duo Mobile, Authy i slične.',
  want_to_scan_qr_code: 'Želite da skenirate QR kod?',
  enter_one_time_code: 'Unesite jednokratni kod',
  enter_one_time_code_link_description:
    'Unesite šestocifreni verifikacioni kod koji je generisala aplikacija za autentifikaciju.',
  enter_one_time_code_description:
    'Verifikacija u dva koraka je omogućena za ovaj nalog. Unesite jednokratni kod prikazan u povezanoj aplikaciji za autentifikaciju.',
  enter_email_verification_code: 'Unesite verifikacioni kod iz e-maila',
  enter_email_verification_code_description:
    'Verifikacija u dva koraka je omogućena za ovaj nalog. Unesite verifikacioni kod poslat e-mailom na {{identifier}}.',
  enter_phone_verification_code: 'Unesite verifikacioni kod iz SMS-a',
  enter_phone_verification_code_description:
    'Verifikacija u dva koraka je omogućena za ovaj nalog. Unesite verifikacioni kod poslat SMS-om na {{identifier}}.',
  link_another_mfa_factor: 'Pređi na drugi način',
  save_backup_code: 'Sačuvajte svoj rezervni kod',
  save_backup_code_description:
    'Možete koristiti jedan od ovih rezervnih kodova za pristup nalogu ako imate problema sa drugim načinima verifikacije u dva koraka. Svaki kod se može iskoristiti samo jednom.',
  backup_code_hint: 'Obavezno ih kopirajte i sačuvajte na sigurnom mjestu.',
  new_backup_codes_generated:
    'Novi rezervni kodovi su zamijenili stare. Sačuvajte ih na sigurnom mjestu što prije.',
  enter_a_backup_code: 'Unesite rezervni kod',
  enter_backup_code_description:
    'Unesite rezervni kod koji ste sačuvali kada je verifikacija u dva koraka prvi put omogućena.',
  create_a_passkey: 'Kreirajte pristupni ključ',
  create_passkey_description:
    'Registrujte pristupni ključ pomoću biometrije uređaja, sigurnosnih ključeva (npr. YubiKey) ili drugih dostupnih načina.',
  try_another_verification_method: 'Pokušajte sa drugim načinom verifikacije',
  verify_via_passkey: 'Potvrdite pristupnim ključem',
  verify_via_passkey_description:
    'Koristite pristupni ključ da potvrdite identitet lozinkom ili biometrijom uređaja, skeniranjem QR koda ili USB sigurnosnim ključem kao što je YubiKey.',
  trust_this_device_title: 'Vjeruj ovom uređaju',
  trust_this_device_description:
    'Pri budućim prijavama možete preskočiti MFA verifikaciju na ovom uređaju.',
  trust_this_device_one: 'Vjeruj ovom uređaju {{count}} dan',
  trust_this_device_two: 'Vjeruj ovom uređaju {{count}} dana',
  trust_this_device_few: 'Vjeruj ovom uređaju {{count}} dana',
  trust_this_device_many: 'Vjeruj ovom uređaju {{count}} dana',
  trust_this_device_other: 'Vjeruj ovom uređaju {{count}} dana',
  secret_key_copied: 'Tajni ključ je kopiran.',
  backup_code_copied: 'Rezervni kod je kopiran.',
  webauthn_not_supported: 'WebAuthn nije podržan u ovom pregledaču.',
  webauthn_failed_to_create: 'Kreiranje nije uspjelo. Pokušajte ponovo.',
  webauthn_failed_to_verify: 'Verifikacija nije uspjela. Pokušajte ponovo.',
};

export default Object.freeze(mfa);
