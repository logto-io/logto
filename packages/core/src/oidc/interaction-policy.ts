/**
 * @file The interaction policy that decides from `acr_values` and `max_age` whether the
 * authorization request needs an interaction, fails strictly with
 * `unmet_authentication_requirements`, and tells Experience how to handle the login prompt.
 *
 * OpenID Connect treats `acr_values` as an ordered list of acceptable classes. Logto resolves it as
 * an ordered preference, like other providers that evaluate the listed policies in order and fall
 * back on failure: a session that satisfies the first listed supported class needs no interaction,
 * and a session that satisfies a later one still starts a step-up that pursues the first class the
 * user can reach. `prompt=none` is the one exception — no UI is possible and the policy never reads
 * the user's enrolled methods, so a session that satisfies any listed class is accepted.
 *
 * The policy never decides reachability, which is what keeps it from reading the user's methods:
 * Experience selects the pursued class from the same list and finishes only once it is met. A
 * request that the session already satisfies through a later class is therefore finished inside
 * the interaction without a prompt, and a request that cannot be reached at all fails with
 * `unmet_authentication_requirements` rather than issuing a weaker token.
 */
import { UserScope } from '@logto/core-kit';
import {
  AuthenticationContextMode,
  acrSatisfies,
  isLogtoAcr,
  type LogtoAcr,
  type LoginPromptAuthenticationContextDetails,
} from '@logto/schemas';
import { assert, conditional } from '@silverhand/essentials';
import { errors, interactionPolicy, type KoaContextWithOIDC } from 'oidc-provider';

import type { EnvSet } from '#src/env-set/index.js';
import type Libraries from '#src/tenants/Libraries.js';
import type Queries from '#src/tenants/Queries.js';

import { shouldTreatAsCimdClient } from './cimd/index.js';
import { getHealableLegacyRejectedResourceScopes } from './legacy-grant-rejection.js';
import {
  computeOrganizationConsentScopes,
  getEnabledOrganizationConsentConfig,
  getRequestedResourceIndicators,
  getValidRequestedOrganizationScopes,
  parseRequestedScopes,
} from './organization-consent-scopes.js';
import {
  isIncrementalConsentCandidate,
  isReservedResource,
  resolveIsThirdPartyApplication,
} from './resource.js';
import { computeUserConsentScopes } from './user-consent-scopes.js';
import { readOptionalQueryString } from './utils.js';

const { Check, Prompt, base } = interactionPolicy;

/**
 * Single-session OIDC `prompt=select_account` prompt name.
 *
 * Logto maintains a single active session per browser (not concurrent multi-account sessions):
 * when an active session exists, the user can confirm continuing with that account (preserving
 * the original `auth_time`) or choose `'another'` to start a fresh sign-in that signs out and
 * replaces the current session if a different account authenticates.
 */
export const selectAccountPrompt = 'select_account';

export const isAccountSelectionPending = ({ oidc }: KoaContextWithOIDC) =>
  Boolean(oidc.session?.accountId) &&
  !oidc.result?.login &&
  !oidc.params?.one_time_token &&
  oidc.promptPending(selectAccountPrompt);

export const isFreshAccountSignInPending = ({ oidc }: KoaContextWithOIDC) =>
  !oidc.result?.login && oidc.result?.[selectAccountPrompt] === 'another';

/**
 * Route an active-session `one_time_token` request carrying `prompt=select_account` through the
 * `consent` prompt so `koaConsentGuard` can enforce `/switch-account` confirmation when
 * `login_hint` differs from the signed-in user (instead of jumping straight to `login`).
 */
export const isOneTimeTokenConsentPending = ({ oidc }: KoaContextWithOIDC) =>
  Boolean(oidc.session?.accountId) &&
  !oidc.result?.login &&
  !oidc.result?.consent &&
  Boolean(oidc.params?.one_time_token) &&
  oidc.promptPending(selectAccountPrompt);

const hasSessionForStepUp = (ctx: KoaContextWithOIDC) =>
  Boolean(ctx.oidc.session?.accountId) && !isFreshAccountSignInPending(ctx);

/** The login prompt reason written when an authenticated session does not satisfy the request. */
export const acrUnmetReason = 'acr_unmet';

/**
 * The interaction-result key Experience writes when a pure step-up finished because the OIDC
 * session already satisfied the class it pursues. That finish submits no `login` result, so the
 * resume check needs the marker to tell a finished step-up from a pass that never went through one.
 */
export const stepUpSatisfiedBySessionKey = 'stepUpSatisfiedBySession';

/**
 * Resolve the supported classes from `acr_values`, preserving the caller's order and ignoring
 * unsupported values and duplicates. Returns `undefined` when the request carries no `acr_values`
 * (the provider already normalizes an empty parameter to `undefined`), so such a request behaves
 * exactly as it does today; an empty array means every requested value is unsupported.
 */
export const resolveRequestedAcrValues = (acrValues?: unknown): LogtoAcr[] | undefined =>
  conditional(
    typeof acrValues === 'string' && [
      ...new Set(acrValues.split(' ').filter((value) => isLogtoAcr(value))),
    ]
  );

const getRequestedAcrValues = ({ oidc }: KoaContextWithOIDC) =>
  resolveRequestedAcrValues(oidc.params?.acr_values);

/**
 * Whether the session's authentication is within the requested `max_age`. The provider rewrites
 * `max_age=0` into `prompt=login` before the policy runs, so it is handled by the prompt check.
 */
const isSessionFresh = ({ oidc }: KoaContextWithOIDC) => {
  const { session, params } = oidc;

  return params?.max_age === undefined || !session?.past(Number(params.max_age));
};

/** Whether the session's `acr` satisfies the class the caller listed first. */
const satisfiesFirstRequestedAcr = ({ oidc }: KoaContextWithOIDC, [first]: LogtoAcr[]) =>
  first !== undefined && acrSatisfies(oidc.session?.acr, first);

/** Whether the session's `acr` satisfies any class the caller listed. */
const satisfiesAnyRequestedAcr = ({ oidc }: KoaContextWithOIDC, requestedAcrValues: LogtoAcr[]) =>
  requestedAcrValues.some((acr) => acrSatisfies(oidc.session?.acr, acr));

/**
 * Whether the request itself forces a fresh authentication event, which the context the session
 * already carries can never satisfy: `prompt=login`, which the provider also sets for
 * `max_age=0`, or a `max_age` the session does not meet.
 */
const isReauthenticationRequired = (ctx: KoaContextWithOIDC) =>
  ctx.oidc.promptPending('login') || !isSessionFresh(ctx);

/**
 * Whether the provider matched the resume route. The route alone does not prove the interaction
 * was submitted — revisiting the authorization URL while it is pending lands here too — so the
 * check pairs it with {@link isInteractionSubmitted}. `oidc.result` is not a signal on its own:
 * `loadGrant` runs before the interaction policy on the first pass and records app-level access
 * control in `oidc.result` whenever the session already has a grant for a registered client.
 */
const isResumedPass = ({ oidc }: KoaContextWithOIDC) => oidc.route.endsWith('resume');

/**
 * Whether the interaction submitted a result before this pass: a `login` result, or the marker
 * Experience writes when the session already satisfied the pursued class and nothing was verified.
 * The route alone is not enough — revisiting the authorization URL while the step-up is pending
 * also lands on `resume`, with no submission behind it.
 */
const isInteractionSubmitted = ({ oidc }: KoaContextWithOIDC) =>
  Boolean(oidc.result?.login) || oidc.result?.[stepUpSatisfiedBySessionKey] === true;

/**
 * Whether an authenticated session ends the request on the first pass. A request that forces a
 * fresh authentication — `prompt=login`, which the provider also sets for `max_age=0`, or an unmet
 * `max_age` — never does. Otherwise `prompt=none` has no UI to pursue the preference order, so any
 * listed class the session can prove is accepted; without it only the first listed class is.
 */
const isFirstPassSatisfied = (ctx: KoaContextWithOIDC, requestedAcrValues: LogtoAcr[]) => {
  const { oidc } = ctx;

  if (isReauthenticationRequired(ctx)) {
    return false;
  }

  return oidc.promptPending('none')
    ? satisfiesAnyRequestedAcr(ctx, requestedAcrValues)
    : satisfiesFirstRequestedAcr(ctx, requestedAcrValues);
};

/**
 * The check that evaluates `acr_values` and `max_age` against the OIDC session. It runs first in
 * the login prompt so that `prompt=none` on an unmet request answers
 * `unmet_authentication_requirements` rather than the provider's `max_age` error.
 *
 * 1. Every requested value unsupported: fail before any interaction.
 * 2. No session: the `no_session` check applies and the sign-in never enters step-up mode; the
 *    prompt-level details carry only the requested values (see {@link buildInteractionPolicy}).
 * 3. On the pass after an interaction was submitted, accept a session that satisfies any listed
 *    class within `max_age`, because Experience only finishes once the class it pursues is met and
 *    that class is one of the listed ones. The submission is the signal — a `login` result, or the
 *    marker written when the session already satisfied the class — because the route alone cannot
 *    tell a finished interaction from a revisit of the authorization URL. A resumed pass without a
 *    submission falls through to rule 4 and asks for the prompt again; so does a submission that
 *    verified nothing and has since aged out of `max_age`, since the next prompt carries
 *    `reauthenticationRequired`. Fail instead of prompting again once a `login` result still does
 *    not satisfy the request, so it never loops into another prompt and never issues a token with
 *    insufficient assurance. The resumed pass is detected by route, never by `oidc.result`, which
 *    the first pass already carries for application-level access control.
 * 4. Otherwise, on the first pass, continue without interaction only when the session satisfies
 *    the first listed class and `max_age`, and `prompt=login` was not requested — or, for
 *    `prompt=none`, any listed class. Any other case requests a step-up that carries the whole
 *    requested list: Experience pursues the first class the user can reach, and finishes without UI
 *    when the session already satisfies it.
 *
 * The policy never reads the user's enrolled methods; whether a class is reachable is decided
 * inside the interaction.
 */
const buildAcrUnmetCheck = () =>
  new Check(
    acrUnmetReason,
    'requested authentication context could not be obtained',
    'unmet_authentication_requirements',
    (ctx) => {
      const requestedAcrValues = getRequestedAcrValues(ctx);

      if (!requestedAcrValues) {
        return Check.NO_NEED_TO_PROMPT;
      }

      if (requestedAcrValues.length === 0) {
        throw new errors.UnmetAuthenticationRequirements(
          'none of the requested acr_values is supported'
        );
      }

      if (!hasSessionForStepUp(ctx)) {
        return Check.NO_NEED_TO_PROMPT;
      }

      // The pass after an interaction was submitted: the session now carries the context the
      // interaction achieved, so an unmet request is final. The submission itself is the signal — a
      // `login` result, or the marker a step-up writes when the session already satisfied the class
      // and nothing was verified. A resumed pass without either never went through Experience
      // (revisiting the authorization URL lands on the same route), so it falls through to the
      // first-pass rule and asks for the prompt again instead of accepting a weaker class.
      if (isResumedPass(ctx) && isInteractionSubmitted(ctx)) {
        if (isSessionFresh(ctx) && satisfiesAnyRequestedAcr(ctx, requestedAcrValues)) {
          return Check.NO_NEED_TO_PROMPT;
        }

        // A step-up that verified nothing leaves the session as it was, so it can age out of
        // `max_age` before this pass; ask for the fresh authentication the next prompt carries. A
        // `login` result that still misses `max_age` is final, since prompting again would loop.
        if (!isSessionFresh(ctx) && !ctx.oidc.result?.login) {
          return Check.REQUEST_PROMPT;
        }

        throw new errors.UnmetAuthenticationRequirements(
          'the authentication context achieved by the interaction does not satisfy the request'
        );
      }

      return isFirstPassSatisfied(ctx, requestedAcrValues)
        ? Check.NO_NEED_TO_PROMPT
        : Check.REQUEST_PROMPT;
    },
    (ctx): LoginPromptAuthenticationContextDetails => {
      const requestedAcrValues = getRequestedAcrValues(ctx) ?? [];

      // The details are only collected when the check requested the prompt, which requires at
      // least one supported class.
      assert(
        requestedAcrValues.length > 0,
        new TypeError('The step-up prompt requires a supported ACR value')
      );

      return {
        authenticationContext: {
          requestedAcrValues,
          mode: AuthenticationContextMode.StepUp,
          reauthenticationRequired: isReauthenticationRequired(ctx),
        },
      };
    }
  );

/** The tenant dependencies the incremental consent checks read. */
type InteractionPolicyDependencies = {
  envSet: EnvSet;
  queries: Queries;
  libraries: Libraries;
};

/** The consent prompt reason when the user has not approved the requested API scopes. */
export const userConsentRequiredReason = 'user_consent_required';

/** The consent prompt reason when the bound organization has not approved the request. */
export const organizationConsentRequiredReason = 'organization_consent_required';

/** The consent prompt reason when the Grant rejected requested scopes before incremental consent. */
export const legacyRejectedScopesReason = 'legacy_rejected_scopes';

/** Only registered third-party applications persist user and organization consent. */
const isRegisteredThirdPartyConsent = async (
  { oidc: { session, client } }: KoaContextWithOIDC,
  { envSet, queries }: InteractionPolicyDependencies
): Promise<boolean> =>
  Boolean(session?.accountId) &&
  client !== undefined &&
  isIncrementalConsentCandidate(
    client.clientId,
    shouldTreatAsCimdClient(envSet, client.clientId)
  ) &&
  (await resolveIsThirdPartyApplication(queries, client.clientId)) === true;

/**
 * An organization can put a scope in the shared Grant without the user approving it for
 * their own account. Leave unsaved Grants to the provider's native checks. On resume, a
 * user with no organizations can have org scopes in the Grant that the page never listed;
 * check for missing user approval on the next authorization instead of reopening the page.
 */
const buildUserConsentCheck = (dependencies: InteractionPolicyDependencies) =>
  new Check(
    userConsentRequiredReason,
    'the user has not consented to the requested API scopes',
    'consent_required',
    async (ctx) => {
      const { session, client, params, entities, result } = ctx.oidc;
      const grantIssuedAt = entities.Grant?.iat;
      const requestedResourceIndicators = getRequestedResourceIndicators(params?.resource);

      if (
        grantIssuedAt === undefined ||
        result?.consent !== undefined ||
        !session?.accountId ||
        !client ||
        [...requestedResourceIndicators].every((indicator) => isReservedResource(indicator)) ||
        !(await isRegisteredThirdPartyConsent(ctx, dependencies))
      ) {
        return Check.NO_NEED_TO_PROMPT;
      }

      const { findConsent } = dependencies.queries.applications.userConsentUsers;
      const consent = await findConsent(client.clientId, session.accountId, grantIssuedAt);

      // A missing row or one created after this Grant keeps the session on legacy rules.
      if (!consent) {
        return Check.NO_NEED_TO_PROMPT;
      }

      const { getApplicationUserConsentResourceScopes } = dependencies.libraries.applications;
      const { missingResourceScopes } = computeUserConsentScopes({
        enabledScopes: await getApplicationUserConsentResourceScopes(client.clientId),
        requestedScopes: parseRequestedScopes(params?.scope),
        requestedResourceIndicators,
        consentedScopes: consent.resourceScopes,
        legacyRejectedResourceScopes: {},
      });

      return missingResourceScopes.length > 0 ? Check.REQUEST_PROMPT : Check.NO_NEED_TO_PROMPT;
    }
  );

/**
 * The per-organization consent check.
 *
 * `oidc-provider`'s Grant has no organization dimension, so once it holds the requested scopes the
 * native checks pass for any `organization_id`. This check asks for consent when the bound
 * organization has no consent row for the application and user, or when the request carries
 * valid organization-level scopes the row has not approved yet.
 *
 * It reads only `application_user_consent_organizations`, never the membership table, so a
 * non-member and an unconnected member both get `consent_required` under `prompt=none`. An
 * `organization_id` without `UserScope.Organizations` only brands the sign-in and is ignored.
 * If the application enabled another requested scope after the page loaded, the resumed pass
 * can ask for that scope because the user has not yet seen it.
 */
const buildOrganizationConsentCheck = (dependencies: InteractionPolicyDependencies) =>
  new Check(
    organizationConsentRequiredReason,
    'the organization has not consented to the requested scopes',
    'consent_required',
    async (ctx) => {
      const { session, client, params } = ctx.oidc;
      const organizationId = readOptionalQueryString(params?.organization_id);
      const requestedScopes = parseRequestedScopes(params?.scope);

      if (
        !organizationId ||
        !requestedScopes.includes(UserScope.Organizations) ||
        !session?.accountId ||
        !client ||
        !(await isRegisteredThirdPartyConsent(ctx, dependencies))
      ) {
        return Check.NO_NEED_TO_PROMPT;
      }

      const { queries, libraries } = dependencies;
      const consentRow = await queries.applications.userConsentOrganizations.findConsent(
        client.clientId,
        session.accountId,
        organizationId
      );

      if (!consentRow) {
        // A custom page may omit the requested organization. Finish sign-in without granting
        // access to it, then ask again on the next authorization.
        return ctx.oidc.result?.consent === undefined
          ? Check.REQUEST_PROMPT
          : Check.NO_NEED_TO_PROMPT;
      }

      const enabledConfig = await getEnabledOrganizationConsentConfig(libraries, client.clientId);
      const { missingResourceScopes } = computeOrganizationConsentScopes({
        enabledConfig,
        requestedOrgConfig: getValidRequestedOrganizationScopes({
          enabledConfig,
          requestedScopes,
          requestedResourceIndicators: getRequestedResourceIndicators(params?.resource),
        }),
        consentRow,
      });

      return missingResourceScopes.length > 0 ? Check.REQUEST_PROMPT : Check.NO_NEED_TO_PROMPT;
    }
  );

/**
 * Temporary check that reopens consent for scopes a pre-launch consent wrote into `Grant.rejected`
 * (see `legacy-grant-rejection.ts`). The provider treats rejected scopes as decided, so without
 * this check they never prompt again.
 *
 * Only rejected scopes the request asks for and the resource server still offers count, so a
 * scope the application disabled cannot loop. The pass right after a consent submission is
 * skipped: that submission already cleared what it confirmed, and the next authorization request
 * checks again.
 */
const buildLegacyRejectedScopesCheck = (dependencies: InteractionPolicyDependencies) =>
  new Check(
    legacyRejectedScopesReason,
    'previously rejected scopes were requested again',
    'consent_required',
    async (ctx) => {
      const { oidc } = ctx;

      if (!oidc.entities.Grant?.rejected?.resources || oidc.result?.consent) {
        return Check.NO_NEED_TO_PROMPT;
      }

      const healableScopes = getHealableLegacyRejectedResourceScopes(
        oidc.entities.Grant,
        oidc.requestParamScopes,
        oidc.resourceServers ?? {}
      );

      return Object.keys(healableScopes).length > 0 &&
        (await isRegisteredThirdPartyConsent(ctx, dependencies))
        ? Check.REQUEST_PROMPT
        : Check.NO_NEED_TO_PROMPT;
    }
  );

/**
 * Build the interaction policy: the provider's default policy with:
 * - the `select_account` prompt registered before `login` for single-session account selection
 *   (paired with `sign_in_with_another_account` on `login` when the user chooses another account,
 *   and `one_time_token_consent` on `consent` so active-session one-time token links go through
 *   `koaConsentGuard` / `/switch-account` confirmation);
 * - the `acr_values` / `max_age` check registered first in the login prompt.
 *
 * The login prompt details always carry the requested values when the request has supported
 * `acr_values`, so a sign-in without a session (where the `no_session` check applies and the
 * check above stays silent) can treat the requested list as one more completion requirement. When
 * the check requests a step-up, its own details replace this entry with the full step-up context.
 *
 * With `dependencies`, the consent prompt also runs the incremental consent checks
 * after the provider's own, so `prompt=none` keeps reporting the native reason first.
 */
export const buildInteractionPolicy = (
  dependencies?: InteractionPolicyDependencies
): interactionPolicy.DefaultPolicy => {
  const policy = base();
  const loginPrompt = policy.get('login');
  const consentPrompt = policy.get('consent');

  assert(loginPrompt, new TypeError('The default interaction policy has no login prompt'));
  assert(consentPrompt, new TypeError('The default interaction policy has no consent prompt'));

  loginPrompt.checks.add(buildAcrUnmetCheck(), 0);

  // Single-session account selection for interactive OIDC sign-in (`prompt=select_account`).
  const selectAccount = new Prompt({ name: selectAccountPrompt, requestable: true });
  selectAccount.checks.remove(`${selectAccountPrompt}_prompt`);
  selectAccount.checks.add(
    new Check(
      'select_account_prompt',
      'The end-user must choose an account',
      'account_selection_required',
      isAccountSelectionPending
    )
  );
  policy.add(selectAccount, 0);
  loginPrompt.checks.add(
    new Check(
      'sign_in_with_another_account',
      'The end-user chose to sign in with another account',
      'login_required',
      isFreshAccountSignInPending
    )
  );
  consentPrompt.checks.add(
    new Check(
      'one_time_token_consent',
      'One-time token requires consent guard evaluation',
      'consent_required',
      isOneTimeTokenConsentPending
    )
  );

  if (dependencies) {
    consentPrompt.checks.add(buildOrganizationConsentCheck(dependencies));
    consentPrompt.checks.add(buildUserConsentCheck(dependencies));
    consentPrompt.checks.add(buildLegacyRejectedScopesCheck(dependencies));
  }

  const { details: baseDetails } = loginPrompt;

  // eslint-disable-next-line @silverhand/fp/no-mutation -- the provider's policy is a mutable builder
  loginPrompt.details = async (ctx) => {
    const requestedAcrValues = getRequestedAcrValues(ctx);

    return {
      ...(await baseDetails?.(ctx)),
      ...conditional(
        requestedAcrValues &&
          requestedAcrValues.length > 0 &&
          ({
            authenticationContext: { requestedAcrValues },
          } satisfies LoginPromptAuthenticationContextDetails)
      ),
    };
  };

  return policy;
};
