import { emailRegEx, phoneInputRegEx, phoneRegEx } from '@logto/core-kit';
import { type TestIdentifier, type TestIdentifiersConfig } from '@logto/schemas';
import { parsePhoneNumber } from '@logto/shared/universal';

type TestIdentifierRow = {
  /** An email address or a phone number. */
  identifier: string;
  code: string;
  expiresAt?: number;
};

export type TestIdentifiersFormData = { identifiers: TestIdentifierRow[] };

const isEmail = (identifier: string) => identifier.includes('@');

/** Emails and phone numbers are compared in the same way as the server does. */
const normalizeIdentifier = (identifier: string) => {
  const trimmed = identifier.trim();
  return isEmail(trimmed) ? trimmed.toLowerCase() : parsePhoneNumber(trimmed);
};

export const isValidIdentifier = (identifier: string) => {
  const trimmed = identifier.trim();

  return isEmail(trimmed)
    ? emailRegEx.test(trimmed)
    : phoneInputRegEx.test(trimmed) && phoneRegEx.test(parsePhoneNumber(trimmed));
};

export const isDuplicateIdentifier = (rows: TestIdentifierRow[], index: number) => {
  const current = rows[index];

  return (
    current !== undefined &&
    rows.some(
      ({ identifier }, rowIndex) =>
        rowIndex !== index &&
        normalizeIdentifier(identifier) === normalizeIdentifier(current.identifier)
    )
  );
};

export const testIdentifiersFormParser = {
  fromConfig: ({ identifiers }: TestIdentifiersConfig): TestIdentifiersFormData => ({
    identifiers: identifiers.map((item) => ({
      identifier: 'email' in item ? item.email : `+${item.phone}`,
      code: item.code,
      expiresAt: item.expiresAt,
    })),
  }),
  toConfig: ({ identifiers }: TestIdentifiersFormData): TestIdentifiersConfig => ({
    identifiers: identifiers.map(({ identifier, code, expiresAt }): TestIdentifier => {
      const trimmed = identifier.trim();

      return {
        ...(isEmail(trimmed) ? { email: trimmed } : { phone: parsePhoneNumber(trimmed) }),
        code,
        ...(expiresAt !== undefined && { expiresAt }),
      };
    }),
  }),
};
