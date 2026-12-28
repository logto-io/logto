/* eslint-disable max-lines -- Locale catalog mirrors the complete Account Center phrase schema. */
const account_center = {
  home: {
    title: 'Stranica nije pronađena',
    description: 'Ova stranica nije dostupna.',
  },
  page: {
    title: 'Nalog',
    security_title: 'Sigurnost',
    security_description: 'Ovdje promijenite podešavanja naloga da biste ga zaštitili.',
    profile_title: 'Lični podaci',
    profile_description: 'Ovdje promijenite svoje lične podatke.',
    sidebar_personal_info: 'Lični podaci',
    sidebar_security: 'Sigurnost',
    sidebar_sessions: 'Sesije',
    support: 'Podrška',
    user_menu: 'Korisnički meni',
    sign_out: 'Odjavi se',
  },
  verification: {
    error_send_failed: 'Slanje verifikacionog koda nije uspjelo. Pokušajte kasnije.',
    error_invalid_code: 'Verifikacioni kod nije ispravan ili je istekao.',
    error_verify_failed: 'Verifikacija nije uspjela. Unesite kod ponovo.',
    step_up_not_completed: 'Potvrda identiteta nije završena. Vaš nalog nije izmijenjen.',
  },
  email: {
    title: 'Povežite e-mail',
    description: 'Povežite svoj e-mail za prijavu ili lakši oporavak naloga.',
    verification_title: 'Unesite verifikacioni kod iz e-maila',
    verification_description: 'Verifikacioni kod je poslat na vaš e-mail {{email_address}}.',
    success: 'Primarni e-mail je uspješno povezan.',
  },
  phone: {
    title: 'Povežite broj telefona',
    description: 'Povežite svoj broj telefona za prijavu ili lakši oporavak naloga.',
    verification_title: 'Unesite verifikacioni kod iz SMS-a',
    verification_description: 'Verifikacioni kod je poslat na vaš telefon {{phone_number}}.',
    success: 'Primarni telefon je uspješno povezan.',
  },
  username: {
    title: 'Postavite korisničko ime',
    description: 'Korisničko ime može sadržati samo slova, brojeve i donje crte.',
    policy_description: '{{requirements}}',
    success: 'Korisničko ime je uspješno ažurirano.',
  },
  security: {
    add: 'Dodaj',
    change: 'Promijeni',
    remove: 'Ukloni',
    not_set: 'Nije postavljeno',
    social_sign_in: 'Prijava putem društvenih mreža',
    social_not_linked: 'Nije povezano',
    email_phone: 'E-mail / telefon',
    email: 'E-mail',
    phone: 'Telefon',
    password: 'Lozinka',
    configured: 'Podešeno',
    not_configured: 'Nije podešeno',
    two_step_verification: 'Verifikacija u dva koraka',
    authenticator_app: 'Aplikacija za autentifikaciju',
    passkeys: 'Pristupni ključevi',
    backup_codes: 'Rezervni kodovi',
    email_verification_code: 'Verifikacioni kod putem e-maila',
    phone_verification_code: 'Verifikacioni kod putem telefona',
    passkeys_count_one: '{{count}} pristupni ključ',
    passkeys_count_few: '{{count}} pristupna ključa',
    passkeys_count_other: '{{count}} pristupnih ključeva',
    backup_codes_count_one: 'Preostao {{count}} kod',
    backup_codes_count_few: 'Preostala {{count}} koda',
    backup_codes_count_other: 'Preostalo {{count}} kodova',
    manage: 'Upravljaj',
    turn_on_2_step_verification_description:
      'Dodajte još jedan sloj sigurnosti. Prilikom prijave tražiće se i drugi korak verifikacije.',
    two_step_verification_incomplete_description:
      'Verifikacija u dva koraka je uključena, ali još nije aktivna.',
    two_step_verification_off_description:
      'Verifikacija u dva koraka je isključena u vašim podešavanjima. Sigurnosna pravila i dalje mogu zahtijevati dodatnu verifikaciju.',
    turn_off_2_step_verification: 'Isključite verifikaciju u dva koraka',
    turn_off_2_step_verification_description:
      'Isključivanjem verifikacije u dva koraka uklanjate dodatni sloj zaštite naloga prilikom prijave. Želite li zaista da nastavite?',
    disable_2_step_verification: 'Isključi',
    no_verification_method_warning:
      'Podešavanje nije završeno. Dodajte način verifikacije ispod da biste završili podešavanje verifikacije u dva koraka.',
    two_step_verification_load_failed:
      'Učitavanje podešavanja verifikacije u dva koraka nije uspjelo. Pokušajte ponovo.',
    two_step_verification_retry: 'Pokušaj ponovo',
    passkey_sign_in_prompt: 'Predlaži podešavanje pristupnog ključa',
    passkey_sign_in_prompt_description:
      'Kada je uključeno, predlagaćemo vam da podesite pristupni ključ za bržu i sigurniju prijavu.',
    account_removal: 'Uklanjanje naloga',
    delete_your_account: 'Izbrišite svoj nalog',
    delete_account: 'Izbriši nalog',
    remove_username_confirmation_title: 'Uklonite korisničko ime',
    remove_username_confirmation_description:
      'Nakon uklanjanja više se nećete moći prijaviti ovim korisničkim imenom. Želite li zaista da nastavite?',
    remove_email_confirmation_title: 'Uklonite e-mail adresu',
    remove_email_confirmation_description:
      'Nakon uklanjanja više se nećete moći prijaviti ovom e-mail adresom. Želite li zaista da nastavite?',
    remove_phone_confirmation_title: 'Uklonite broj telefona',
    remove_phone_confirmation_description:
      'Nakon uklanjanja više se nećete moći prijaviti ovim brojem telefona. Želite li zaista da nastavite?',
    email_removed: 'E-mail adresa je uspješno uklonjena.',
    phone_removed: 'Broj telefona je uspješno uklonjen.',
    username_removed: 'Korisničko ime je uspješno uklonjeno.',
    remove_email_verification_code_confirmation_title: 'Uklonite verifikacioni kod putem e-maila',
    remove_email_verification_code_confirmation_description:
      'Na ovu e-mail adresu više nećete dobijati kodove za verifikaciju u dva koraka. Adresa ostaje na vašem nalogu.',
    remove_phone_verification_code_confirmation_title: 'Uklonite verifikacioni kod putem telefona',
    remove_phone_verification_code_confirmation_description:
      'Na ovaj broj telefona više nećete dobijati kodove za verifikaciju u dva koraka. Broj ostaje na vašem nalogu.',
    trusted_devices: {
      title: 'Pouzdani MFA uređaji',
      current_device: 'Trenutni uređaj',
      expires_on: 'Ističe {{date}}',
      unknown_location: 'Nepoznata lokacija',
      remove: 'Ukloni',
      removed: 'Pouzdani uređaj je uspješno uklonjen.',
      loading: 'Učitavanje...',
      empty: 'Nema pouzdanih uređaja.',
      load_failed: 'Učitavanje pouzdanih uređaja nije uspjelo. Pokušajte ponovo.',
      retry: 'Pokušaj ponovo',
      remove_confirmation_title: 'Ukloniti pouzdani uređaj?',
      remove_confirmation_description:
        'Pri sljedećoj prijavi na ovom uređaju moraćete ponovo da završite MFA verifikaciju. Vaša trenutna sesija ostaje aktivna.',
    },
    personal_access_tokens: {
      title: 'Lični pristupni tokeni',
      description:
        'Koristite lične pristupne tokene za autentifikaciju prema API-jima u svoje ime. Ostaju aktivni dok ne isteknu ili ih ne opozovete, čak i ako se odjavite ili promijenite lozinku.',
      create: 'Kreiraj novi token',
      created_at: 'Kreiran {{date}}',
      expires_on: 'Ističe {{date}}',
      expired_on: 'Istekao {{date}}',
      expired: 'Istekao',
      never_expires: 'Nikad ne ističe',
      never_expires_warning:
        'Ovaj token nema datum isteka. Radi veće sigurnosti kreirajte novi token sa datumom isteka i opozovite ovaj.',
      rename: 'Preimenuj',
      revoke: 'Opozovi',
      loading: 'Učitavanje...',
      empty: 'Nema ličnih pristupnih tokena.',
      load_failed: 'Učitavanje ličnih pristupnih tokena nije uspjelo. Pokušajte ponovo.',
      retry: 'Pokušaj ponovo',
      create_modal_title: 'Kreirajte lični pristupni token',
      create_modal_description: 'Dajte tokenu opisni naziv i izaberite period važenja.',
      token_name: 'Naziv tokena',
      token_name_placeholder: 'Moj token',
      expiration: 'Istek',
      expiration_days: '{{count}} dana',
      created_modal_title: 'Lični pristupni token je kreiran',
      show_once_warning:
        'Ovaj token više nećete moći da vidite. Kopirajte ga sada i sačuvajte na sigurnom mjestu.',
      copied: 'Lični pristupni token je kopiran.',
      rename_modal_title: 'Preimenujte lični pristupni token',
      rename_modal_description: 'Unesite novi naziv za ovaj lični pristupni token.',
      renamed: 'Lični pristupni token je uspješno preimenovan.',
      revoke_confirmation_title: 'Opozvati lični pristupni token?',
      revoke_confirmation_description:
        'Sve aplikacije ili skripte koje koriste „{{name}}“ odmah će izgubiti pristup. Želite li zaista da nastavite?',
      revoked: 'Lični pristupni token je uspješno opozvan.',
    },
  },
  social: {
    linked: 'Nalog {{connector}} je uspješno povezan.',
    removed: 'Nalog {{connector}} je uspješno uklonjen.',
    not_enabled:
      'Ovaj način prijave putem društvene mreže nije omogućen. Obratite se administratoru za pomoć.',
    remove_confirmation_title: 'Uklonite nalog društvene mreže',
    remove_confirmation_description:
      'Ako uklonite {{connector}}, možda se nećete moći prijaviti na taj način dok ga ponovo ne dodate.',
  },
  password: {
    title: 'Postavite lozinku',
    description: 'Kreirajte novu lozinku da biste zaštitili svoj nalog.',
    success: 'Lozinka je uspješno ažurirana.',
  },

  code_verification: {
    send: 'Pošalji verifikacioni kod',
    resend: 'Još nije stigao? <a>Pošalji ponovo verifikacioni kod</a>',
    resend_countdown: 'Još nije stigao? Pošaljite ponovo za {{seconds}} s',
  },

  email_verification: {
    email_label: 'E-mail adresa',
  },
  phone_verification: {
    phone_label: 'Broj telefona',
  },
  mfa: {
    totp_already_added: 'Već ste dodali aplikaciju za autentifikaciju. Prvo uklonite postojeću.',
    totp_not_enabled:
      'Jednokratni kod iz aplikacije za autentifikaciju nije omogućen. Obratite se administratoru za pomoć.',
    backup_code_already_added:
      'Već imate aktivne rezervne kodove. Iskoristite ih ili uklonite prije generisanja novih.',
    backup_code_not_enabled: 'Rezervni kod nije omogućen. Obratite se administratoru za pomoć.',
    backup_code_requires_other_mfa:
      'Za rezervne kodove prvo morate podesiti drugi način MFA verifikacije.',
    passkey_not_enabled: 'Pristupni ključ nije omogućen. Obratite se administratoru za pomoć.',
    passkey_already_registered:
      'Ovaj pristupni ključ je već registrovan na vašem nalogu. Koristite drugi autentifikator.',
  },
  update_success: {
    default: {
      title: 'Uspješno ažurirano',
      description: 'Vaše izmjene su uspješno sačuvane.',
    },
    email: {
      title: 'E-mail adresa je ažurirana!',
      description: 'E-mail adresa vašeg naloga je uspješno promijenjena.',
    },
    phone: {
      title: 'Broj telefona je ažuriran!',
      description: 'Broj telefona vašeg naloga je uspješno promijenjen.',
    },
    username: {
      title: 'Korisničko ime je ažurirano!',
      description: 'Korisničko ime vašeg naloga je uspješno promijenjeno.',
    },
    password: {
      title: 'Lozinka je ažurirana!',
      description: 'Lozinka vašeg naloga je uspješno promijenjena.',
    },
    totp: {
      title: 'Aplikacija za autentifikaciju je dodata!',
      description: 'Vaša aplikacija za autentifikaciju je uspješno povezana sa nalogom.',
    },
    totp_replaced: {
      title: 'Aplikacija za autentifikaciju je zamijenjena!',
      description: 'Vaša aplikacija za autentifikaciju je uspješno zamijenjena.',
    },
    backup_code: {
      title: 'Rezervni kodovi su generisani!',
      description: 'Vaši rezervni kodovi su sačuvani. Čuvajte ih na sigurnom mjestu.',
    },
    passkey: {
      title: 'Pristupni ključ je dodat!',
      description: 'Vaš pristupni ključ je uspješno povezan sa nalogom.',
    },
    social: {
      title: 'Nalog društvene mreže je povezan!',
      description: 'Vaš nalog društvene mreže je uspješno povezan.',
    },
  },
  backup_code: {
    title: 'Rezervni kodovi',
    description:
      'Možete koristiti jedan od ovih rezervnih kodova za pristup nalogu ako imate problema sa drugim načinima verifikacije u dva koraka. Svaki kod se može iskoristiti samo jednom.',
    copy_hint: 'Obavezno ih kopirajte i sačuvajte na sigurnom mjestu.',
    generate_new_title: 'Generišite nove rezervne kodove',
    generate_new: 'Generiši nove rezervne kodove',
  },
  passkey: {
    title: 'Pristupni ključevi',
    added: 'Dodato: {{date}}',
    last_used: 'Posljednje korišćenje: {{date}}',
    never_used: 'Nikad',
    unnamed: 'Neimenovani pristupni ključ',
    renamed: 'Pristupni ključ je uspješno preimenovan.',
    deleted: 'Pristupni ključ je uspješno uklonjen.',
    add_another_title: 'Dodajte još jedan pristupni ključ',
    add_another_description:
      'Registrujte pristupni ključ pomoću biometrije uređaja, sigurnosnih ključeva (npr. YubiKey) ili drugih dostupnih načina.',
    add_passkey: 'Dodaj pristupni ključ',
    delete_confirmation_title: 'Uklonite pristupni ključ',
    delete_confirmation_description:
      'Ako uklonite ovaj pristupni ključ, više nećete moći da ga koristite za verifikaciju.',
    rename_passkey: 'Preimenuj pristupni ključ',
    rename_description: 'Unesite novi naziv za ovaj pristupni ključ.',
    name_this_passkey: 'Imenujte pristupni ključ ovog uređaja',
    name_passkey_description:
      'Uspješno ste potvrdili ovaj uređaj za verifikaciju u dva koraka. Prilagodite naziv da biste ga prepoznali ako imate više ključeva.',
    name_input_label: 'Naziv',
  },
  sessions: {
    page_title: 'Sesije',
    page_description: 'Upravljajte aktivnim sesijama i odobrenim aplikacijama trećih strana.',
    title: 'Sesije',
    current_session: 'Trenutna sesija',
    signed_in_at: 'Prijava: {{date}}',
    revoke_session: 'Odjavi',
    revoke_session_title: 'Odjavite sesiju',
    revoke_session_description:
      'Ovim ćete odjaviti sesiju i opozvati sav povezani pristup. Želite li zaista da nastavite?',
    no_other_sessions: 'Nema drugih aktivnih sesija.',
    loading: 'Učitavanje...',
    third_party_apps_title: 'Aplikacije trećih strana',
    no_third_party_apps: 'Nema odobrenih aplikacija trećih strana.',
    third_party_apps_load_failed:
      'Učitavanje aplikacija trećih strana nije uspjelo. Pokušajte ponovo.',
    granted_at: 'Odobreno {{date}}',
    no_active_device_authorizations: 'Nema aktivnih odobrenja za uređaje',
    organizations: 'Organizacije:',
    show_more: 'Prikaži još {{count}}',
    show_less: 'Prikaži manje',
    revoke_access: 'Opozovi pristup',
    revoke_access_title: 'Opozvati pristup?',
    revoke_access_label: 'Opozovi pristup aplikacije {{app}} organizaciji {{organization}}',
    revoke_access_description:
      'Ovim se opoziva pristup aplikacije {{app}} organizaciji {{organization}} na svim uređajima. Vaše članstvo i pristup koji ste odobrili svom ličnom nalogu ili drugim organizacijama neće se promijeniti.',
    revoke_all: 'Opozovi sav pristup',
    revoke_all_title: 'Opozvati sav pristup?',
    revoke_all_description:
      'Ovim se opoziva pristup aplikacije {{app}} vašem nalogu na svim uređajima i brišu sve vaše saglasnosti za organizacije date ovoj aplikaciji. Ostaćete prijavljeni. Da biste vratili pristup, moraćete ponovo da odobrite aplikaciju.',
    revoke_personal_description:
      'Ovim se opoziva pristup aplikacije {{app}} vašem nalogu na svim uređajima. Ostaćete prijavljeni. Da biste vratili pristup, moraćete ponovo da odobrite aplikaciju.',
    revoke_organizations_description:
      'Ovim se brišu sve vaše saglasnosti za organizacije date aplikaciji {{app}}: {{organizations}}. Da biste vratili pristup, moraćete ponovo da odobrite aplikaciju.',
    token_warning: 'Ranije izdati pristupni tokeni mogu ostati važeći dok ne isteknu.',
    dynamic_app: 'Dinamička aplikacija',
    client_id: 'ID klijenta: {{clientId}}',
    revoke_grant: 'Ukloni',
    revoke_grant_title: 'Uklonite pristup aplikacije treće strane',
    revoke_grant_description:
      'Ovim se opoziva pristup odobren ovoj aplikaciji. Ranije izdati pristupni tokeni mogu ostati važeći dok ne isteknu. Želite li zaista da nastavite?',
    revoke_grant_failed: 'Opozivanje nekih odobrenja nije uspjelo. Pokušajte ponovo.',
  },
};

export default Object.freeze(account_center);
/* eslint-enable max-lines */
