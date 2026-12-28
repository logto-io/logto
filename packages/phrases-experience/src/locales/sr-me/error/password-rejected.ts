import { type PasswordRejectionCode } from '@logto/core-kit';

type BreakdownKeysToObject<Key extends string> = {
  [K in Key as K extends `${infer A}.${string}` ? A : K]: K extends `${string}.${infer B}`
    ? BreakdownKeysToObject<B>
    : string;
};

type RejectionPhrases = BreakdownKeysToObject<PasswordRejectionCode>;

const password_rejected = {
  too_short: 'Najmanja dužina je {{min}}.',
  too_long: 'Najveća dužina je {{max}}.',
  character_types: 'Najmanji broj različitih vrsta znakova: {{min}}.',
  unsupported_characters: 'Pronađen je nepodržan znak.',
  pwned: 'Izbjegavajte jednostavne lozinke koje je lako pogoditi.',
  restricted_found: 'Izbjegavajte prekomjernu upotrebu sljedećeg: {{list, list}}.',
  restricted: {
    repetition: 'ponovljeni znakovi',
    sequence: 'uzastopni znakovi',
    user_info: 'vaši lični podaci',
    words: 'riječi vezane za proizvod',
  },
} satisfies RejectionPhrases & {
  // Use for displaying a list of restricted issues
  restricted_found: string;
};

export default Object.freeze(password_rejected);
