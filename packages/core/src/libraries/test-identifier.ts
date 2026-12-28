import { TemplateType } from '@logto/connector-kit';
import { type Passcode } from '@logto/schemas';

import { EnvSet } from '#src/env-set/index.js';
import { normalizeRecipient } from '#src/sentinel/message-rate-guard.js';
import type Queries from '#src/tenants/Queries.js';

/** A fixed code must not satisfy MFA, so these types always use a random code. */
const mfaTemplateTypes: ReadonlySet<string> = new Set([
  TemplateType.MfaVerification,
  TemplateType.BindMfa,
]);

export const createTestIdentifierLibrary = (queries: Queries) => {
  /** Get the fixed verification code if the recipient is an unexpired test identifier. */
  const findFixedCode = async (type: string, recipient: string): Promise<string | undefined> => {
    // Test identifiers
    if (!EnvSet.values.isDevFeaturesEnabled || mfaTemplateTypes.has(type)) {
      return;
    }

    const { identifiers } = await queries.logtoConfigs.getTestIdentifiersConfig();

    if (identifiers.length === 0) {
      return;
    }

    const normalizedRecipient = normalizeRecipient(recipient);

    return identifiers.find(
      (identifier) =>
        (identifier.expiresAt === undefined || identifier.expiresAt > Date.now()) &&
        normalizeRecipient('email' in identifier ? identifier.email : identifier.phone) ===
          normalizedRecipient
    )?.code;
  };

  /** Whether the passcode was created with the fixed code of its recipient. */
  const hasFixedCode = async ({ type, code }: Passcode, recipient: string): Promise<boolean> =>
    code !== null && code === (await findFixedCode(type, recipient));

  return { findFixedCode, hasFixedCode };
};
