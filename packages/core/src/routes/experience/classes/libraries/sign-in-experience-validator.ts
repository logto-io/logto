/* eslint-disable max-lines */
import {
  AlternativeSignUpIdentifier,
  ForgotPasswordMethod,
  InteractionEvent,
  MfaFactor,
  MissingProfile,
  type SignInExperience,
  SignInIdentifier,
  SignInMode,
  VerificationType,
} from '@logto/schemas';

import RequestError from '#src/errors/RequestError/index.js';
import { validateEmailAgainstBlocklistPolicy } from '#src/libraries/sign-in-experience/index.js';
import type Libraries from '#src/tenants/Libraries.js';
import type Queries from '#src/tenants/Queries.js';
import assertThat from '#src/utils/assert-that.js';

import { type InteractionProfile } from '../../types.js';
import { sortMfaFactors } from '../helpers.js';
import { type EnterpriseSsoVerification } from '../verifications/enterprise-sso-verification.js';
import { type VerificationRecord } from '../verifications/index.js';
import { type OneTimeTokenVerification } from '../verifications/one-time-token-verification.js';

const getEmailIdentifierFromVerificationRecord = (verificationRecord: VerificationRecord) => {
  switch (verificationRecord.type) {
    case VerificationType.Password:
    case VerificationType.OneTimeToken:
    case VerificationType.EmailVerificationCode:
    case VerificationType.PhoneVerificationCode: {
      const {
        identifier: { type, value },
      } = verificationRecord;

      return type === SignInIdentifier.Email ? value : undefined;
    }
    case VerificationType.Social: {
      const { socialUserInfo } = verificationRecord;
      return socialUserInfo?.email;
    }
    case VerificationType.EnterpriseSso: {
      const { enterpriseSsoUserInfo } = verificationRecord;
      return enterpriseSsoUserInfo?.email;
    }
    default: {
      break;
    }
  }
};

/**
 * @remarks
 * In our legacy `signUp.identifiers` field design, a list of {@link SignInIdentifier} is accepted.
 *
 * `signUp.identifiers` represents the primary identifier for the user to sign up.
 * If more than one identifier is provided, the user can choose one of them to sign up.
 * The supported case suppose to be `['email', 'phone']`. In this case, the user can sign up with either email or phone.
 * However, the current implementation does not provide a safe guard for invalid cases like `['email', 'username']`.
 * Use this function to safely parse the mandatory primary identifier. Always early return if the primary identifier is found.
 */
const parseMandatoryPrimaryIdentifier = (
  identifiers: SignInIdentifier[]
): MissingProfile | undefined => {
  const identifiersSet = new Set(identifiers);

  if (identifiersSet.has(SignInIdentifier.Username)) {
    return MissingProfile.username;
  }

  if (identifiersSet.has(SignInIdentifier.Email)) {
    return identifiersSet.has(SignInIdentifier.Phone)
      ? MissingProfile.emailOrPhone
      : MissingProfile.email;
  }

  if (identifiersSet.has(SignInIdentifier.Phone)) {
    return MissingProfile.phone;
  }
};

const filterOutBackupCodeFactor = (factors: MfaFactor[]) =>
  factors.filter((factor) => factor !== MfaFactor.BackupCode);

/**
 *  SignInExperienceValidator class provides all the sign-in experience settings validation logic.
 *
 * - Guard the interaction event based on the sign-in experience settings
 * - Guard the identification method based on the sign-in experience settings
 * - Guard the email identifier with SSO enabled domains
 */
export class SignInExperienceValidator {
  private signInExperienceDataCache?: SignInExperience;

  constructor(
    private readonly libraries: Libraries,
    private readonly queries: Queries
  ) {}

  /**
   * @param event - The interaction event to guard
   * @param hasVerifiedOneTimeToken - Whether there is a verified one-time token verification record
   * @throws {RequestError} with status 403 if the interaction event is not allowed
   */
  public async guardInteractionEvent(event: InteractionEvent, hasVerifiedOneTimeToken = false) {
    const { signInMode } = await this.getSignInExperienceData();

    switch (event) {
      case InteractionEvent.SignIn: {
        assertThat(
          signInMode !== SignInMode.Register,
          new RequestError({ code: 'auth.forbidden', status: 403 })
        );
        break;
      }
      case InteractionEvent.Register: {
        assertThat(
          signInMode !== SignInMode.SignIn ||
            // This guarantees new users can still be created through one-time token
            // authentication even if the registration is turned off.
            hasVerifiedOneTimeToken,
          new RequestError({ code: 'auth.forbidden', status: 403 })
        );
        break;
      }
      case InteractionEvent.ForgotPassword: {
        break;
      }
    }
  }

  /**
   * Without sign-up identifiers, a new user can only be created from a social identity, an
   * enterprise SSO identity or the email of a verified one-time token.
   *
   * @throws {RequestError} with status 422 if the new user has none of them
   */
  public async guardSignUpMethod(
    { socialIdentity, enterpriseSsoIdentity, primaryEmail }: InteractionProfile,
    oneTimeToken?: OneTimeTokenVerification
  ) {
    const {
      signUp: { identifiers },
    } = await this.getSignInExperienceData();
    const isOneTimeTokenEmail =
      oneTimeToken?.isVerified && oneTimeToken.identifier.value === primaryEmail;

    assertThat(
      identifiers.length > 0 ||
        Boolean(socialIdentity ?? enterpriseSsoIdentity) ||
        isOneTimeTokenEmail,
      new RequestError({ code: 'user.sign_in_method_not_enabled', status: 422 })
    );
  }

  public async guardIdentificationMethod(
    event: InteractionEvent.ForgotPassword | InteractionEvent.SignIn,
    verificationRecord: VerificationRecord
  ) {
    const hasVerifiedOneTimeToken =
      verificationRecord.type === VerificationType.OneTimeToken && verificationRecord.isVerified;

    if (hasVerifiedOneTimeToken) {
      return;
    }

    await this.guardInteractionEvent(event);

    switch (event) {
      case InteractionEvent.SignIn: {
        await this.guardSignInVerificationMethod(verificationRecord);
        break;
      }
      case InteractionEvent.ForgotPassword: {
        await this.guardForgotPasswordVerificationMethod(verificationRecord);
        break;
      }
    }
  }

  public async getEnabledSsoConnectorsByEmail(email: string) {
    const domain = email.split('@')[1];
    const { singleSignOnEnabled } = await this.getSignInExperienceData();

    if (!singleSignOnEnabled || !domain) {
      return [];
    }

    const { getAvailableSsoConnectors } = this.libraries.ssoConnectors;
    const availableSsoConnectors = await getAvailableSsoConnectors();

    return availableSsoConnectors.filter(({ domains }) => {
      const normalizedDomains = domains.map((item) => item.toLowerCase());
      return normalizedDomains.includes(domain.toLowerCase());
    });
  }

  public async getMfaSettings() {
    const { mfa } = await this.getSignInExperienceData();

    return mfa;
  }

  /**
   * Get all MFA factors that are currently considered enabled for binding validation.
   *
   * @remarks
   * This is the broadest "enabled" set for binding-time checks:
   * - Includes all factors in `mfa.factors`.
   * - Includes `WebAuthn` when passkey sign-in is enabled, even if it is not explicitly listed
   *   in `mfa.factors`.
   * - Keeps `BackupCode` in the returned set.
   *
   * @example
   * Used when validating user-submitted binding requests, to ensure every requested factor is
   * actually enabled by tenant settings before accepting the bind operation.
   */
  public async getMfaFactorsEnabledForBinding() {
    const { mfa, passkeySignIn } = await this.getSignInExperienceData();

    return sortMfaFactors([
      ...new Set([...mfa.factors, ...(passkeySignIn.enabled ? [MfaFactor.WebAuthn] : [])]),
    ]);
  }

  /**
   * Get actionable MFA factors that can be presented to end users for binding.
   *
   * @remarks
   * This is derived from {@link getMfaFactorsEnabledForBinding} and excludes `BackupCode`.
   * Backup code is not treated as a primary, user-facing binding option for "bind an MFA factor now"
   * prompts.
   *
   * @example
   * Used in adaptive MFA flows when risk requires MFA and the user has no available verification
   * factor, to populate `availableFactors` in `user.missing_mfa` responses.
   */
  public async getBindableMfaFactors() {
    const enabledFactors = await this.getMfaFactorsEnabledForBinding();

    return filterOutBackupCodeFactor(enabledFactors);
  }

  /**
   * Get MFA factors configured in sign-in experience for policy-fulfillment checks.
   *
   * @remarks
   * This method reflects explicit MFA configuration only:
   * - Reads from `mfa.factors`.
   * - Excludes `BackupCode`.
   * - Does not inject passkey-backed `WebAuthn`.
   *
   * Backup code is validated separately as an additive requirement, not as a primary factor candidate.
   *
   * @example
   * Used when checking whether a user has fulfilled mandatory MFA policy (or organization-required
   * MFA), i.e. whether the user has at least one configured primary MFA factor bound.
   */
  public async getConfiguredMfaFactors() {
    const { mfa } = await this.getSignInExperienceData();

    return sortMfaFactors(filterOutBackupCodeFactor(mfa.factors));
  }

  public async getPasswordPolicy() {
    const { passwordPolicy } = await this.getSignInExperienceData();

    return passwordPolicy;
  }

  public async getUsernamePolicy() {
    const { usernamePolicy } = await this.getSignInExperienceData();

    return usernamePolicy;
  }

  public async getPasswordExpirationPolicy() {
    const { passwordExpiration } = await this.getSignInExperienceData();

    return passwordExpiration;
  }

  public async getSocialSignInPolicy() {
    const { socialSignIn } = await this.getSignInExperienceData();

    return socialSignIn;
  }

  public async getSignInExperienceData() {
    this.signInExperienceDataCache ||=
      await this.queries.signInExperiences.findDefaultSignInExperience();

    return this.signInExperienceDataCache;
  }

  /**
   * Whether new-user registration is disabled for the tenant (sign-in only). Used by the
   * verification-code send flow to suppress delivery to unknown recipients: when registration is
   * off, an unregistered recipient can never use the code to authenticate, so a delivered code
   * would only serve account enumeration / spam.
   */
  public async isRegistrationDisabled(): Promise<boolean> {
    const { signInMode } = await this.getSignInExperienceData();

    return signInMode === SignInMode.SignIn;
  }

  public async getMandatoryUserProfileBySignUpMethods(): Promise<Set<MissingProfile>> {
    const {
      signUp: { identifiers, password, secondaryIdentifiers = [] },
    } = await this.getSignInExperienceData();

    const mandatoryUserProfile = new Set<MissingProfile>();

    // Check for mandatory primary identifier
    const mandatoryPrimaryIdentifier = parseMandatoryPrimaryIdentifier(identifiers);
    if (mandatoryPrimaryIdentifier) {
      mandatoryUserProfile.add(mandatoryPrimaryIdentifier);
    }

    for (const { identifier } of secondaryIdentifiers) {
      switch (identifier) {
        case SignInIdentifier.Email: {
          mandatoryUserProfile.add(MissingProfile.email);
          continue;
        }
        case SignInIdentifier.Phone: {
          mandatoryUserProfile.add(MissingProfile.phone);
          continue;
        }
        case SignInIdentifier.Username: {
          mandatoryUserProfile.add(MissingProfile.username);
          continue;
        }
        case AlternativeSignUpIdentifier.EmailOrPhone: {
          mandatoryUserProfile.add(MissingProfile.emailOrPhone);
          continue;
        }
      }
    }

    // Check for mandatory password
    if (password) {
      mandatoryUserProfile.add(MissingProfile.password);
    }

    return mandatoryUserProfile;
  }

  /**
   * Guard the verification records contains email identifier with SSO enabled
   *
   * @remarks
   * Email identifier with SSO enabled domain will be blocked.
   * Can only verify/identify via SSO verification record.
   *
   * @throws {RequestError} with status 422 if the email identifier is SSO enabled
   **/
  public async guardSsoOnlyEmailIdentifier(
    verificationRecord: Exclude<VerificationRecord, EnterpriseSsoVerification>
  ) {
    const emailIdentifier = getEmailIdentifierFromVerificationRecord(verificationRecord);

    if (!emailIdentifier) {
      return;
    }

    const enabledSsoConnectors = await this.getEnabledSsoConnectorsByEmail(emailIdentifier);

    assertThat(
      enabledSsoConnectors.length === 0,
      new RequestError({
        code: 'session.sso_enabled',
        status: 422,
      })
    );
  }

  /**
   * Guard the captcha required based on the captcha policy.
   * Only call this method if captcha is not verified or skipped.
   *
   * @throws {RequestError} with 422 if the captcha is required
   */
  public async guardCaptcha() {
    const { captchaPolicy } = await this.getSignInExperienceData();

    if (!captchaPolicy.enabled) {
      return;
    }

    throw new RequestError({ code: 'session.captcha_required', status: 422 });
  }

  /**
   * Guard the email address is not in the blocklist.
   *
   * @remarks
   * Use this method to guard the email address or domain is not in the blocklist.
   * - guard disposable email domain if enabled
   * - guard email subaddessing if enabled
   * - guard custom email address/domain if provided
   */
  public async guardEmailBlocklist(verificationRecord: VerificationRecord) {
    const email = getEmailIdentifierFromVerificationRecord(verificationRecord);
    if (!email) {
      return;
    }

    const { emailBlocklistPolicy } = await this.getSignInExperienceData();
    await validateEmailAgainstBlocklistPolicy(emailBlocklistPolicy, email);
  }

  /**
   * @throws {RequestError} with status 422 if the verification record type is not enabled
   * @throws {RequestError} with status 422 if the email identifier is SSO enabled
   */
  private async guardSignInVerificationMethod(verificationRecord: VerificationRecord) {
    const {
      signIn: { methods: signInMethods },
      singleSignOnEnabled,
      passkeySignIn,
    } = await this.getSignInExperienceData();

    switch (verificationRecord.type) {
      case VerificationType.Password:
      case VerificationType.EmailVerificationCode:
      case VerificationType.PhoneVerificationCode: {
        // A record created for the subject verifies an enrolled credential offered by the step-up
        // eligibility, not a sign-in method.
        if (verificationRecord.userId) {
          return;
        }

        const {
          identifier: { type },
        } = verificationRecord;

        assertThat(
          signInMethods.some(({ identifier: method, password, verificationCode }) => {
            return (
              method === type &&
              (verificationRecord.type === VerificationType.Password ? password : verificationCode)
            );
          }),
          new RequestError({ code: 'user.sign_in_method_not_enabled', status: 422 })
        );
        break;
      }

      case VerificationType.OneTimeToken:
      case VerificationType.Social: {
        // No need to verify one-time token and social verification methods
        break;
      }
      case VerificationType.EnterpriseSso: {
        assertThat(
          singleSignOnEnabled,
          new RequestError({ code: 'user.sign_in_method_not_enabled', status: 422 })
        );
        break;
      }
      case VerificationType.SignInPasskey: {
        assertThat(
          passkeySignIn.enabled,
          new RequestError({ code: 'user.sign_in_method_not_enabled', status: 422 })
        );
        await this.guardPasskeySignInAgainstSsoUsers(verificationRecord.userId);
        break;
      }
      default: {
        throw new RequestError({ code: 'user.sign_in_method_not_enabled', status: 422 });
      }
    }

    if (verificationRecord.type !== VerificationType.EnterpriseSso) {
      await this.guardSsoOnlyEmailIdentifier(verificationRecord);
    }
  }

  /** Forgot password only supports verification code type verification record */
  private async guardForgotPasswordVerificationMethod(verificationRecord: VerificationRecord) {
    assertThat(
      verificationRecord.type === VerificationType.EmailVerificationCode ||
        verificationRecord.type === VerificationType.PhoneVerificationCode,
      new RequestError({ code: 'session.not_supported_for_forgot_password', status: 422 })
    );

    const { forgotPasswordMethods } = await this.getSignInExperienceData();

    // If forgotPasswordMethods is null, fallback to connector-based validation (allow all)
    if (forgotPasswordMethods) {
      if (verificationRecord.type === VerificationType.EmailVerificationCode) {
        assertThat(
          forgotPasswordMethods.includes(ForgotPasswordMethod.EmailVerificationCode),
          new RequestError({ code: 'session.not_supported_for_forgot_password', status: 422 })
        );
      }

      if (verificationRecord.type === VerificationType.PhoneVerificationCode) {
        assertThat(
          forgotPasswordMethods.includes(ForgotPasswordMethod.PhoneVerificationCode),
          new RequestError({ code: 'session.not_supported_for_forgot_password', status: 422 })
        );
      }
    }
  }

  /**
   * Passkey sign-in is not allowed for SSO users.
   * @throws {RequestError} with status 422 if the user is an SSO user
   */
  private async guardPasskeySignInAgainstSsoUsers(userId?: string) {
    assertThat(userId, 'session.identifier_not_found');

    const ssoIdentities =
      await this.queries.userSsoIdentities.findUserSsoIdentitiesByUserId(userId);

    assertThat(ssoIdentities.length === 0, 'session.passkey_sign_in.sso_users_not_allowed');
  }
}
/* eslint-enable max-lines */
