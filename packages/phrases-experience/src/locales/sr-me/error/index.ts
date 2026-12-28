import password_rejected from './password-rejected.js';

const error = {
  general_required: 'Obavezno je unijeti {{types, list(type: disjunction;)}}',
  general_invalid: 'Neispravan unos: {{types, list(type: disjunction;)}}',
  invalid_min_max_input: 'Unesena vrijednost mora biti između {{minValue}} i {{maxValue}}',
  invalid_min_max_length:
    'Dužina unesene vrijednosti mora biti između {{minLength}} i {{maxLength}}',
  username_required: 'Korisničko ime je obavezno',
  password_required: 'Lozinka je obavezna',
  username_exists: 'Korisničko ime već postoji',
  username_should_not_start_with_number: 'Korisničko ime ne smije počinjati brojem',
  username_invalid_charset: 'Korisničko ime može sadržati samo slova, brojeve ili donje crte.',
  username_too_short: 'Najmanja dužina korisničkog imena (broj znakova): {{min}}.',
  username_too_long: 'Najveća dužina korisničkog imena (broj znakova): {{max}}.',
  username_uppercase_not_allowed: 'Velika slova nijesu dozvoljena u korisničkom imenu.',
  username_lowercase_not_allowed: 'Mala slova nijesu dozvoljena u korisničkom imenu.',
  username_numbers_not_allowed: 'Brojevi nijesu dozvoljeni u korisničkom imenu.',
  username_underscore_not_allowed: 'Donje crte nijesu dozvoljene u korisničkom imenu.',
  invalid_email: 'E-mail nije ispravan',
  invalid_phone: 'Broj telefona nije ispravan',
  passwords_do_not_match: 'Lozinke se ne podudaraju.',
  invalid_passcode: 'Verifikacioni kod nije ispravan.',
  device_code_required: 'Kod je obavezan.',
  invalid_device_code: 'Kod uređaja nije ispravan.',
  device_flow_aborted: 'Zahtjev za prijavu je prekinut.',
  invalid_connector_auth: 'Autorizacija nije ispravna',
  invalid_connector_request: 'Podaci konektora nijesu ispravni',
  unknown: 'Nepoznata greška.',
  invalid_session: 'Sesija nije pronađena. Vratite se nazad i ponovo se prijavite.',
  timeout: 'Zahtjev je istekao.',
  password_rejected,
  sso_not_enabled: 'Jedinstvena prijava nije omogućena za ovaj e-mail nalog.',
  invalid_link: 'Neispravan link',
  invalid_link_description: 'Vaš jednokratni token je možda istekao ili više nije važeći.',
  captcha_verification_failed: 'Captcha provjera nije uspjela.',
  send_verification_code_failed: 'Slanje verifikacionog koda nije uspjelo. Pokušajte kasnije.',
  send_verification_code_failed_use_password:
    'Slanje verifikacionog koda nije uspjelo. Prijavite se lozinkom.',
  terms_acceptance_required: 'Potrebno je prihvatiti uslove',
  terms_acceptance_required_description: 'Morate prihvatiti uslove da biste nastavili.',
  something_went_wrong: 'Došlo je do greške',
  account_suspended: 'Nalog je suspendovan',
  account_suspended_description: 'Ovaj nalog je suspendovan. Obratite se administratoru za pomoć.',
  access_denied: 'Pristup odbijen',
  application_access_denied:
    'Nemate dozvolu za pristup ovoj aplikaciji.\nObratite se administratoru za pomoć.',
  feature_not_enabled:
    'Nemate dozvolu za pristup ovoj funkciji. Obratite se administratoru za pomoć.',
  wallet_not_found:
    'Ethereum novčanik nije pronađen. Instalirajte ekstenziju novčanika za pregledač i pokušajte ponovo.',
  wallet_not_supported:
    'Prijava novčanikom je podržana samo u pregledaču sa instaliranom ekstenzijom novčanika.',
  wallet_request_rejected: 'Zahtjev novčaniku je odbijen. Pokušajte ponovo.',
  wallet_unsupported_chain:
    'Vaš novčanik je povezan sa nepodržanom mrežom. Promijenite mrežu i pokušajte ponovo.',
  wallet_signature_invalid: 'Potpis novčanika nije ispravan ili je istekao. Pokušajte ponovo.',
  organization_access_denied: 'Pristup organizaciji odbijen',
  organization_membership_required:
    'Nijeste član ove organizacije.\nObratite se administratoru ili pređite na drugi nalog.',
};

export default Object.freeze(error);
