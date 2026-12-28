const step_up = {
  verify_your_identity: 'Potvrdite svoj identitet',
  choose_method_description:
    'Da biste nastavili, potvrdite da ste to vi na jedan od sljedećih načina.',
  password: 'Lozinka',
  password_description: 'Unesite lozinku svog naloga',
  enter_password_description: 'Unesite lozinku svog naloga da biste nastavili.',
  enter_verification_code_description: 'Unesite verifikacioni kod poslat na {{identifier}}.',
  subject_proof_description:
    'Da biste nastavili, potvrdite da ste to vi putem naloga povezanog sa vašim. Zatim možete podesiti način verifikacije.',
  subject_mismatch: 'Nalog se ne podudara',
  subject_mismatch_description:
    'Nalog koji ste koristili nije povezan sa vašim nalogom. Koristite povezani nalog i, ako je potrebno, promijenite nalog kod provajdera.',
  no_method_available: 'Nema dostupnog načina verifikacije',
  no_method_available_description:
    'Vaš nalog nema način kojim se ova verifikacija može završiti. Obratite se administratoru za pomoć.',
};

export default Object.freeze(step_up);
