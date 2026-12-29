import { TemplateType } from '@logto/connector-kit';

import { EnvSet } from '#src/env-set/index.js';
import { normalizeRecipient } from '#src/sentinel/message-rate-guard.js';
import type Queries from '#src/tenants/Queries.js';

/**
 * The only types that can use a fixed code. All others, such as MFA and the verification for
 * sensitive account changes, always use a random code.
 */
const fixedCodeTemplateTypes: ReadonlySet<TemplateType> = new Set([
  TemplateType.SignIn,
  TemplateType.Register,
  TemplateType.ForgotPassword,
]);

export const createTestIdentifierLibrary = (queries: Queries) => {
  /** Get the fixed verification code if the recipient is an unexpired test identifier. */
  const findFixedCode = async (
    type: TemplateType,
    recipient: string
  ): Promise<string | undefined> => {
    // Test identifiers
    if (!EnvSet.values.isDevFeaturesEnabled || !fixedCodeTemplateTypes.has(type)) {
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

  return { findFixedCode };
};
