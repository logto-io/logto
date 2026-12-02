import { MfaFactor, type LogContextPayload } from '@logto/schemas';

import { isArray, isRecord } from '#src/utils/type.js';

const sensitiveDataMask = '******';

const nullCharacter = String.fromCodePoint(0);
const safeSensitiveDataKeys = new Set(['passwordverified', 'haspassword']);
const exactSensitiveDataKeys = new Set([
  'authorization',
  'xfunctionskey',
  'token',
  'backupcodes',
  'connectorsession',
  'samlresponse',
  'ssosessionid',
  'assertioncontent',
]);
const idpInitiatedSamlSsoSessionKey = 'idpinitiatedsamlssosession';
const codeVerificationLogKey =
  /^Interaction\.[^.]+\.(?:Identifier\.VerificationCode|Verification\.(?:(?:Mfa)?(?:Email|Phone)VerificationCode|BackupCode|Totp))\.(?:Create|Submit)$/;
const submittedCodeKeys = new Set(['code', 'verificationcode']);
const sensitiveDataKeyFragments = [
  'secret',
  'password',
  'apikey',
  'privatekey',
  'credential',
  'cookie',
];

/** PostgreSQL rejects U+0000 anywhere in `jsonb`, including object keys. */
const stripNullCharactersFromString = (value: string): string =>
  value.includes(nullCharacter) ? value.replaceAll(nullCharacter, '') : value;

const normalizeSensitiveDataKey = (key: string) => key.replaceAll(/[_-]/g, '').toLowerCase();

const shouldOmitSensitiveDataKey = (normalizedKey: string) =>
  normalizedKey.startsWith('script') ||
  normalizedKey.endsWith('script') ||
  normalizedKey.includes('environmentvariables');

const isSensitiveDataKey = (normalizedKey: string, value: unknown) => {
  const isSafePasswordStatus =
    safeSensitiveDataKeys.has(normalizedKey) && typeof value === 'boolean';
  const isSafeApplicationSecretMetadata =
    normalizedKey === 'applicationsecret' &&
    isRecord(value) &&
    Object.keys(value).length === 1 &&
    typeof value.name === 'string';

  return (
    !isSafePasswordStatus &&
    !isSafeApplicationSecretMetadata &&
    (exactSensitiveDataKeys.has(normalizedKey) ||
      normalizedKey.endsWith('token') ||
      sensitiveDataKeyFragments.some((fragment) => normalizedKey.includes(fragment)))
  );
};

/**
 * Logto stores every backup code list (`codes`) and verified backup code (`code`) next to
 * `type: 'BackupCode'`. Other `code` / `codes` keys, such as ones in custom data or identity
 * provider profiles, stay readable.
 */
const isBackupCodeField = (normalizedKey: string, record: Record<string, unknown>) =>
  (normalizedKey === 'codes' || normalizedKey === 'code') && record.type === MfaFactor.BackupCode;

type SanitizeOptions = {
  logKey?: string;
  maskCode?: boolean;
  maskId?: boolean;
};

const isScopedSensitiveKey = ({
  normalizedKey,
  element,
  record,
  isSamlCallback,
  maskSubmittedCode,
  maskId,
}: {
  normalizedKey: string;
  element: unknown;
  record: Record<string, unknown>;
  isSamlCallback: boolean;
  maskSubmittedCode: boolean;
  maskId: boolean;
}) =>
  isBackupCodeField(normalizedKey, record) ||
  // The SAML POST binding logs the encoded assertion directly as `context`.
  (isSamlCallback && normalizedKey === 'context' && typeof element === 'string') ||
  (maskSubmittedCode && submittedCodeKeys.has(normalizedKey)) ||
  (maskId && normalizedKey === 'id');

export const sanitizeSensitiveDataRecord = (
  value: Record<string, unknown>,
  { logKey, maskCode = false, maskId = false }: SanitizeOptions = {}
): Record<string, unknown> => {
  const isSamlCallback = logKey === 'SamlApplication.Callback';
  const isCodeVerification = logKey !== undefined && codeVerificationLogKey.test(logKey);
  const maskSubmittedCode = maskCode || isCodeVerification;
  // Scope code masking to submitted inputs so `error.code` stays readable.
  const nestedCodeContainer = isCodeVerification ? 'payload' : isSamlCallback ? 'query' : undefined;

  return Object.fromEntries(
    Object.entries(value).flatMap(([key, element]) => {
      const sanitizedKey = stripNullCharactersFromString(key);
      const normalizedKey = normalizeSensitiveDataKey(sanitizedKey);

      if (shouldOmitSensitiveDataKey(normalizedKey)) {
        return [];
      }

      const shouldMask =
        element !== undefined &&
        (isSensitiveDataKey(normalizedKey, element) ||
          isScopedSensitiveKey({
            normalizedKey,
            element,
            record: value,
            isSamlCallback,
            maskSubmittedCode,
            maskId,
          }));

      const sanitizedElement = shouldMask
        ? sensitiveDataMask
        : sanitizeSensitiveData(element, {
            maskCode: normalizedKey === nestedCodeContainer,
            maskId: normalizedKey === idpInitiatedSamlSsoSessionKey,
          });

      return [[sanitizedKey, sanitizedElement]];
    })
  );
};

const sanitizeSensitiveData = (
  value: unknown,
  options: Pick<SanitizeOptions, 'maskCode' | 'maskId'>
): unknown => {
  if (typeof value === 'string') {
    return stripNullCharactersFromString(value);
  }

  if (isArray(value)) {
    return value.map((element) => sanitizeSensitiveData(element, options));
  }

  if (isRecord(value)) {
    return sanitizeSensitiveDataRecord(value, options);
  }

  return value;
};

/**
 * Reapply reserved fields after canonicalizing catch-all keys, so inputs such as `\0key` cannot
 * collide with the fields that define the log entry.
 */
export const sanitizeLogContextPayload = ({
  key,
  result,
  ...payload
}: LogContextPayload): LogContextPayload => {
  const logKey = stripNullCharactersFromString(key);

  return {
    ...sanitizeSensitiveDataRecord(payload, { logKey }),
    key: logKey,
    result,
  };
};
