import {
  SignInIdentifier,
  type VerificationIdentifier,
  VerificationType,
  type InteractionIdentifier,
  type User,
  type VerificationCodeSignInIdentifier,
  AdditionalIdentifier,
  type SignInMethodHint,
} from '@logto/schemas';
import { type Nullable } from '@silverhand/essentials';

import type Queries from '#src/tenants/Queries.js';

import type { InteractionProfile } from '../types.js';

import type { VerificationRecord } from './verifications/index.js';

export const findUserByIdentifier = async (
  queries: Queries,
  { type, value }: VerificationIdentifier
) => {
  const { users, signInExperiences } = queries;
  switch (type) {
    case SignInIdentifier.Username: {
      return users.findUserByUsername(value, await signInExperiences.getUsernameCaseSensitive());
    }
    case SignInIdentifier.Email: {
      return users.findUserByEmail(value);
    }
    case SignInIdentifier.Phone: {
      return users.findUserByNormalizedPhone(value);
    }
    case AdditionalIdentifier.UserId: {
      return users.findUserById(value);
    }
  }
};

/**
 * Convert the interaction profile `socialIdentity` to `User['identities']` data format
 */
export const toUserSocialIdentityData = (
  socialIdentity: Required<InteractionProfile>['socialIdentity']
): User['identities'] => {
  const { target, userInfo } = socialIdentity;

  return {
    [target]: {
      userId: userInfo.id,
      details: userInfo,
    },
  };
};

export const interactionIdentifierToUserProfile = (
  identifier: InteractionIdentifier
): { username: string } | { primaryEmail: string } | { primaryPhone: string } => {
  const { type, value } = identifier;
  switch (type) {
    case SignInIdentifier.Username: {
      return { username: value };
    }
    case SignInIdentifier.Email: {
      return { primaryEmail: value };
    }
    case SignInIdentifier.Phone: {
      return { primaryPhone: value };
    }
  }
};

export const codeVerificationIdentifierRecordTypeMap = Object.freeze({
  [SignInIdentifier.Email]: VerificationType.EmailVerificationCode,
  [SignInIdentifier.Phone]: VerificationType.PhoneVerificationCode,
}) satisfies Record<VerificationCodeSignInIdentifier, VerificationType>;

/** Only return the reusable sign-in option, never the identifier value. */
export const toSignInMethodHint = (record: VerificationRecord): Nullable<SignInMethodHint> => {
  switch (record.type) {
    case VerificationType.Password:
    case VerificationType.NewPasswordIdentity:
    case VerificationType.EmailVerificationCode:
    case VerificationType.PhoneVerificationCode: {
      return record.identifier.type === AdditionalIdentifier.UserId
        ? null
        : { type: 'identifier', identifier: record.identifier.type };
    }
    case VerificationType.Social: {
      return { type: 'social', connectorId: record.connectorId };
    }
    case VerificationType.EnterpriseSso: {
      return { type: 'sso' };
    }
    case VerificationType.SignInPasskey: {
      return { type: 'passkey' };
    }
    default: {
      return null;
    }
  }
};
