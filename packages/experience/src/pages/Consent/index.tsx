import { ReservedResource } from '@logto/core-kit';
import { type ConsentInfoResponse, isCimdClientId } from '@logto/schemas';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';

import LandingPageLayout from '@/Layout/LandingPageLayout';
import { consent, getConsentInfo } from '@/apis/consent';
import { abortInteraction } from '@/apis/experience';
import TextLink from '@/components/TextLink';
import useApi from '@/hooks/use-api';
import useErrorHandler, { type ErrorHandlers } from '@/hooks/use-error-handler';
import useGlobalRedirectTo from '@/hooks/use-global-redirect-to';
import ErrorPage from '@/pages/ErrorPage';
import Button from '@/shared/components/Button';
import { searchKeys } from '@/shared/utils/search-parameters';

import ConsentAgreementFooter from './ConsentAgreementFooter';
import OrganizationSelector, { type Organization } from './OrganizationSelector';
import ScopesListCard from './ScopesListCard';
import UnregisteredClientNotice from './UnregisteredClientNotice';
import UserProfile from './UserProfile';
import styles from './index.module.scss';
import {
  getClientIdentifierHost,
  getOrganizationConsentStatus,
  getRedirectUriOrigin,
  getScopeNamesByResource,
} from './util';

/**
 * Resolve how the client identifies itself on the page.
 *
 * An unregistered (CIMD) client is recognized by its identifier alone: the consent info keeps the
 * client identifier URL in `id`, and a registered application id never takes that shape. Its name
 * comes from the metadata document, which may omit `client_name` — the identifier host stands in
 * then, and stays on the page as a permanent identity signal either way.
 */
const getClientDisplayData = ({ application: { id, displayName, name } }: ConsentInfoResponse) => {
  const unregisteredClientHost = isCimdClientId(id) ? getClientIdentifierHost(id) : undefined;

  return {
    unregisteredClientHost,
    applicationName: (displayName ?? name) || (unregisteredClientHost ?? name),
  };
};

const Consent = () => {
  const handleError = useErrorHandler();
  const asyncConsent = useApi(consent);
  const asyncAbort = useApi(abortInteraction);
  const asyncGetConsentInfo = useApi(getConsentInfo);
  const { t } = useTranslation();
  const redirectTo = useGlobalRedirectTo();

  const [consentData, setConsentData] = useState<ConsentInfoResponse>();
  const [isAccessDenied, setIsAccessDenied] = useState(false);
  const [isOrganizationMembershipRequired, setIsOrganizationMembershipRequired] = useState(false);

  const [isConsentLoading, setIsConsentLoading] = useState(false);
  const [isCancelLoading, setIsCancelLoading] = useState(false);

  // DEV: Incremental user and organization consent is enabled by Core for this interaction.
  const isIncrementalConsentEnabled = consentData?.organizationConsent === true;
  const [selectedOrganization, setSelectedOrganization] = useState<Organization>();
  const needsSelection = Boolean(consentData?.organizations?.length && !selectedOrganization);
  // Older responses include organization resources in the top-level missing list.
  const missingUserResourceScopes = useMemo(
    () =>
      consentData?.missingResourceScopes?.filter(
        ({ resource }) => resource.id !== ReservedResource.Organization
      ),
    [consentData?.missingResourceScopes]
  );
  const consentedUserResourceScopes = isIncrementalConsentEnabled
    ? consentData.consentedResourceScopes
    : undefined;

  const consentErrorHandlers: ErrorHandlers = useMemo(
    () => ({
      'oidc.access_denied': () => {
        setIsAccessDenied(true);
      },
      'organization.require_membership': () => {
        setIsOrganizationMembershipRequired(true);
      },
    }),
    []
  );

  const handleConsentError = useCallback(
    async (error: unknown) => {
      await handleError(error, consentErrorHandlers);
    },
    [consentErrorHandlers, handleError]
  );

  const signOut = useCallback(() => {
    const applicationId =
      new URLSearchParams(window.location.search).get(searchKeys.appId) ??
      consentData?.application.id;
    const signOutUrl = new URL('/oidc/session/end', window.location.origin);

    if (applicationId) {
      signOutUrl.searchParams.set('client_id', applicationId);
    }

    window.location.assign(signOutUrl.href);
  }, [consentData?.application.id]);

  const consentHandler = useCallback(async () => {
    const organizationId = selectedOrganization?.id;
    setIsConsentLoading(true);
    const [error, result] = isIncrementalConsentEnabled
      ? await asyncConsent(organizationId, {
          organizationConsent: true,
          approvedScopes: {
            user: getScopeNamesByResource(missingUserResourceScopes, consentedUserResourceScopes),
            organization: getScopeNamesByResource(
              selectedOrganization?.missingResourceScopes,
              selectedOrganization?.consentedResourceScopes
            ),
          },
        })
      : await asyncConsent(organizationId);
    setIsConsentLoading(false);

    if (error) {
      await handleConsentError(error);

      return;
    }

    if (result?.redirectTo) {
      await redirectTo(result.redirectTo);
    }
  }, [
    asyncConsent,
    consentedUserResourceScopes,
    handleConsentError,
    isIncrementalConsentEnabled,
    missingUserResourceScopes,
    redirectTo,
    selectedOrganization,
  ]);

  /**
   * Cancel finishes the interaction with an `access_denied` OAuth error, so the client receives
   * the error together with the original `state` and `iss`. A bare redirect to the redirect URI
   * would drop both.
   */
  const cancelHandler = useCallback(
    async (redirectUri?: string) => {
      setIsCancelLoading(true);
      const [error, result] = await asyncAbort();
      setIsCancelLoading(false);

      // Fall back to the previous behavior when aborting fails, e.g. the interaction has already
      // expired, so the user is not stranded on the consent page.
      if (error || !result?.redirectTo) {
        if (redirectUri) {
          window.location.replace(redirectUri);
          return;
        }

        if (error) {
          await handleError(error);
        }

        return;
      }

      await redirectTo(result.redirectTo);
    },
    [asyncAbort, handleError, redirectTo]
  );

  useEffect(() => {
    const getConsentInfoHandler = async () => {
      const [error, result] = await asyncGetConsentInfo();

      if (error) {
        await handleConsentError(error);

        return;
      }

      if (!result) {
        return;
      }

      setConsentData(result);
      // In Picker Mode, only preselect an organization the user already approved.
      setSelectedOrganization(
        result.organizationConsent && !result.organizationId
          ? result.organizations?.find(
              (organization) => getOrganizationConsentStatus(organization) === 'consented'
            )
          : result.organizations?.[0]
      );
    };

    void getConsentInfoHandler();
  }, [asyncGetConsentInfo, handleConsentError]);

  if (isAccessDenied) {
    return (
      <ErrorPage
        isNavbarHidden
        title="error.access_denied"
        message="error.application_access_denied"
        primaryAction={{
          title: 'account_center.sessions.revoke_session',
          onClick: signOut,
        }}
      />
    );
  }

  const accountSwitchLink = (
    <div className={styles.footerLink}>
      {t('description.not_you')}{' '}
      <TextLink replace to="/sign-in" text="action.use_another_account" />
    </div>
  );

  if (isOrganizationMembershipRequired) {
    return (
      <ErrorPage
        isNavbarHidden
        title="error.organization_access_denied"
        message="error.organization_membership_required"
        primaryAction={{
          title: 'action.return_to_app',
          isLoading: isCancelLoading,
          onClick: () => {
            void cancelHandler(consentData?.redirectUri);
          },
        }}
        footer={accountSwitchLink}
      />
    );
  }

  if (!consentData) {
    return null;
  }

  const {
    application: { termsOfUseUrl, privacyPolicyUrl },
  } = consentData;

  const { unregisteredClientHost, applicationName } = getClientDisplayData(consentData);
  const { redirectUri } = consentData;
  const redirectUriOrigin = redirectUri ? getRedirectUriOrigin(redirectUri) : undefined;
  const hasConsentedScopes =
    isIncrementalConsentEnabled &&
    (Boolean(consentedUserResourceScopes?.length) ||
      Boolean(selectedOrganization?.consentedResourceScopes?.length));
  const isAlreadyApproved =
    isIncrementalConsentEnabled &&
    !consentData.missingOIDCScope?.length &&
    !missingUserResourceScopes?.length &&
    (selectedOrganization
      ? getOrganizationConsentStatus(selectedOrganization) === 'consented'
      : !needsSelection && Boolean(consentedUserResourceScopes?.length));

  return (
    <LandingPageLayout
      title="description.authorize_title"
      titleInterpolation={{
        name: applicationName,
      }}
      thirdPartyBranding={consentData.application.branding}
    >
      {unregisteredClientHost && (
        <UnregisteredClientNotice
          className={styles.unregisteredClientNotice}
          host={unregisteredClientHost}
        />
      )}
      <UserProfile user={consentData.user} />
      <ScopesListCard
        userScopes={consentData.missingOIDCScope}
        missingResourceScopes={missingUserResourceScopes}
        consentedResourceScopes={consentedUserResourceScopes}
        hasConsentedScopes={hasConsentedScopes}
        appName={applicationName}
        className={styles.scopesCard}
      />
      {consentData.organizations && (
        <OrganizationSelector
          className={styles.organizationSelector}
          organizations={consentData.organizations}
          selectedOrganization={selectedOrganization}
          hasConsentedScopes={hasConsentedScopes}
          isIncrementalConsentEnabled={isIncrementalConsentEnabled}
          isReadOnly={isIncrementalConsentEnabled && Boolean(consentData.organizationId)}
          onSelect={setSelectedOrganization}
        />
      )}
      <div className={styles.footerButton}>
        {redirectUri && (
          <Button
            title="action.cancel"
            type="secondary"
            isLoading={isCancelLoading}
            onClick={() => {
              void cancelHandler(redirectUri);
            }}
          />
        )}
        <Button
          title={isAlreadyApproved ? 'action.continue' : 'action.authorize'}
          isLoading={isConsentLoading}
          isDisabled={needsSelection}
          onClick={consentHandler}
        />
      </div>
      <ConsentAgreementFooter
        applicationName={applicationName}
        redirectUriOrigin={redirectUriOrigin}
        termsOfUseUrl={termsOfUseUrl}
        privacyPolicyUrl={privacyPolicyUrl}
      />
      {accountSwitchLink}
    </LandingPageLayout>
  );
};

export default Consent;
