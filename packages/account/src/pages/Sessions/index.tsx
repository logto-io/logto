/* eslint-disable max-lines -- Sessions and third-party grants share their loading and step-up state on this page. */
import classNames from 'classnames';
import { HTTPError } from 'ky';
import { useCallback, useContext, useEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';

import PageContext from '@ac/Providers/PageContextProvider/PageContext';
import { getSessions, getGrants } from '@ac/apis/sessions';
import AccountPageHeader from '@ac/components/AccountPageHeader';
import ConfirmModal from '@ac/components/ConfirmModal';
import PageFooter from '@ac/components/PageFooter';
import { isDevFeaturesEnabled } from '@ac/constants/env';
import { layoutClassNames } from '@ac/constants/layout';
import useApi from '@ac/hooks/use-api';
import useErrorHandler from '@ac/hooks/use-error-handler';
import useStepUp, { useIdentityProof } from '@ac/hooks/use-step-up';
import { isEditableField } from '@ac/utils/security-page';
import { consumePendingStepUpAction, discardPendingStepUp } from '@ac/utils/step-up';

import homeStyles from '../Home/index.module.scss';

import GrantRow from './GrantRow';
import SessionRow from './SessionRow';
import styles from './index.module.scss';
import useRevokeAccess from './use-revoke-access';
import {
  normalizeGrantRows,
  removeRevokedAccess,
  type AccountSession,
  type ApplicationRevocation,
  type GrantedAppRow,
  type RevokeAction,
} from './utils';

const Sessions = () => {
  const { t } = useTranslation();
  const { accountCenterSettings, setToast } = useContext(PageContext);
  const {
    isReady: isIdentityProofReady,
    isChecking: isCheckingIdentityProof,
    checkIdentityProof,
  } = useIdentityProof();
  const { requestStepUp, startStepUp } = useStepUp();
  const [sessions, setSessions] = useState<AccountSession[]>();
  const [grantRows, setGrantRows] = useState<GrantedAppRow[]>([]);
  const [hasGrantLoadingError, setHasGrantLoadingError] = useState(false);
  const [hasLoaded, setHasLoaded] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [revokeTarget, setRevokeTarget] = useState<AccountSession>();
  const [revoking, setRevoking] = useState<RevokeAction>();
  const [incompleteRevocations, setIncompleteRevocations] = useState<ApplicationRevocation[]>([]);
  const handleError = useErrorHandler();
  const isFetchingRef = useRef(false);
  const hasAutoLoadedRef = useRef(false);

  const getSessionsApi = useApi(getSessions, { silent: true });
  const getGrantsApi = useApi(getGrants, { silent: true });
  const revokeAccess = useRevokeAccess();

  const sessionControl = accountCenterSettings?.fields.session;
  const isEditable = isEditableField(sessionControl);
  // DEV: Incremental organization consent
  const showConsents = isDevFeaturesEnabled;
  const lockRevocations = showConsents && Boolean(revoking);

  const fetchData = useCallback(
    async (isResumed = false) => {
      if (isFetchingRef.current) {
        return;
      }
      // eslint-disable-next-line @silverhand/fp/no-mutation
      isFetchingRef.current = true;
      setHasGrantLoadingError(false);
      setIsLoading(true);

      const [sessionResponse, grantResponse] = await Promise.all([
        getSessionsApi(),
        getGrantsApi(),
      ]);

      const [sessionError, sessionResult] = sessionResponse;
      const [grantError, grantResult] = grantResponse;

      if (sessionError) {
        if (await requestStepUp(sessionError, { type: 'load-sessions' }, { isResumed })) {
          return;
        }

        await handleError(sessionError);
        setIsLoading(false);
        // eslint-disable-next-line @silverhand/fp/no-mutation
        isFetchingRef.current = false;
        return;
      }

      if (sessionResult) {
        setSessions(sessionResult.sessions);
      }

      if (grantError) {
        if (await requestStepUp(grantError, { type: 'load-sessions' }, { isResumed })) {
          return;
        }

        await handleError(grantError);
        setHasGrantLoadingError(true);
      } else if (grantResult) {
        setGrantRows(normalizeGrantRows(grantResult));
        setHasGrantLoadingError(false);
      }

      setHasLoaded(true);
      setIsLoading(false);
      // eslint-disable-next-line @silverhand/fp/no-mutation
      isFetchingRef.current = false;
    },
    [getSessionsApi, getGrantsApi, handleError, requestStepUp]
  );

  const handleManage = useCallback(async () => {
    if (await checkIdentityProof()) {
      await fetchData();
      return;
    }

    await startStepUp({ type: 'load-sessions' });
  }, [checkIdentityProof, fetchData, startStepUp]);

  const syncAfterRevoke = useCallback(
    async (action: RevokeAction, error: unknown, isResumed: boolean) => {
      const status = error instanceof HTTPError ? error.response.status : undefined;
      const possiblyIncomplete = Boolean(error) && (status === undefined || status >= 500);
      if (action.type === 'revoke-application-access') {
        // Session cleanup can fail after the last grant and consent disappear from the list.
        setIncompleteRevocations((previous) => {
          const others = previous.filter(
            ({ applicationId }) => applicationId !== action.applicationId
          );
          return possiblyIncomplete ? [...others, action] : others;
        });
      }

      if (!error && !isResumed) {
        if (action.type === 'revoke-session') {
          setSessions((previous) =>
            previous?.filter((item) => item.payload.uid !== action.sessionId)
          );
        } else {
          setGrantRows((previous) => removeRevokedAccess(previous, action));
        }
      }

      // Signing out a device also revokes its grants. A failed DELETE may have changed access.
      const refresh =
        showConsents &&
        action.type !== 'revoke-grant' &&
        (action.type === 'revoke-session' || possiblyIncomplete || status === 404);
      if (isResumed || refresh) {
        await fetchData(true);
      }
    },
    [fetchData, showConsents]
  );

  const handleRevoke = useCallback(
    async (action: RevokeAction, isResumed = false) => {
      // A redirect can restore an action after the feature or edit permission was disabled.
      const isConsent =
        action.type === 'revoke-application-access' || action.type === 'revoke-organization-access';
      if (!isEditable || (isConsent && !showConsents)) {
        if (isResumed) {
          await fetchData(true);
        }
        return;
      }

      setRevoking(action);
      try {
        if (!isResumed && !(await checkIdentityProof())) {
          await startStepUp(action);
          return;
        }

        const [error] = await revokeAccess(action);
        if (error && (await requestStepUp(error, action, { isResumed }))) {
          return;
        }

        if (error) {
          if (action.type === 'revoke-grant' && !(error instanceof HTTPError)) {
            setToast(t('account_center.sessions.revoke_grant_failed'));
          } else {
            await handleError(error);
          }
        }

        await syncAfterRevoke(action, error, isResumed);
      } catch (error: unknown) {
        // A failed redirect must not leave a pending action or lock the page.
        discardPendingStepUp();
        await handleError(error);
      }
      setRevoking(undefined);
    },
    [
      checkIdentityProof,
      fetchData,
      handleError,
      isEditable,
      requestStepUp,
      revokeAccess,
      setToast,
      showConsents,
      startStepUp,
      syncAfterRevoke,
      t,
    ]
  );

  useEffect(() => {
    const action = consumePendingStepUpAction([
      'load-sessions',
      'revoke-session',
      'revoke-grant',
      'revoke-organization-access',
      'revoke-application-access',
    ]);

    if (!action) {
      return;
    }

    // The resumed action owns this page load; do not also auto-load the list.
    // eslint-disable-next-line @silverhand/fp/no-mutation -- Claim the initial load before the auto-load effect.
    hasAutoLoadedRef.current = true;

    if (action.type === 'load-sessions') {
      void fetchData(true);
    } else {
      void handleRevoke(action, true);
    }
  }, [fetchData, handleRevoke]);

  useEffect(() => {
    if (
      !isIdentityProofReady ||
      isCheckingIdentityProof ||
      hasLoaded ||
      isLoading ||
      hasAutoLoadedRef.current
    ) {
      return;
    }

    // eslint-disable-next-line @silverhand/fp/no-mutation -- Start the initial fetch only once.
    hasAutoLoadedRef.current = true;
    void fetchData();
  }, [fetchData, hasLoaded, isCheckingIdentityProof, isIdentityProofReady, isLoading]);

  const currentSession = sessions?.find((item) => item.isCurrent);
  const otherSessions = sessions?.filter((item) => !item.isCurrent) ?? [];
  const apps = hasGrantLoadingError ? [] : grantRows;
  const retryRows = incompleteRevocations.filter(
    ({ applicationId }) => !apps.some((app) => app.applicationId === applicationId)
  );
  const rows = [...apps, ...retryRows];

  return (
    <>
      <div className={homeStyles.container}>
        <AccountPageHeader
          titleKey="account_center.sessions.page_title"
          descriptionKey="account_center.sessions.page_description"
        />
        <div className={classNames(homeStyles.content, layoutClassNames.pageContent)}>
          <div className={classNames(styles.section, layoutClassNames.section)}>
            <div className={classNames(styles.sectionTitle, layoutClassNames.sectionTitle)}>
              {t('account_center.sessions.title')}
            </div>
            <div className={classNames(styles.card, layoutClassNames.card)}>
              {hasLoaded ? (
                <>
                  {currentSession && (
                    <SessionRow isCurrent session={currentSession} isEditable={false} />
                  )}
                  {otherSessions.map((session) => (
                    <SessionRow
                      key={session.payload.uid}
                      session={session}
                      isEditable={isEditable}
                      isRemoving={lockRevocations}
                      onRevoke={() => {
                        setRevokeTarget(session);
                      }}
                    />
                  ))}
                  {otherSessions.length === 0 && (
                    <div className={styles.emptyState}>
                      {t('account_center.sessions.no_other_sessions')}
                    </div>
                  )}
                </>
              ) : (
                <div className={classNames(styles.row, layoutClassNames.row)}>
                  <div className={styles.sessionInfo}>
                    {isLoading || isCheckingIdentityProof || revoking ? (
                      <div className={styles.meta}>{t('account_center.sessions.loading')}</div>
                    ) : (
                      <button
                        type="button"
                        className={styles.actionButton}
                        onClick={() => {
                          void handleManage();
                        }}
                      >
                        {t('account_center.security.manage')}
                      </button>
                    )}
                  </div>
                </div>
              )}
            </div>
          </div>

          {hasLoaded && (
            <div className={classNames(styles.section, layoutClassNames.section)}>
              <div className={classNames(styles.sectionTitle, layoutClassNames.sectionTitle)}>
                {t('account_center.sessions.third_party_apps_title')}
              </div>
              <div className={classNames(styles.card, layoutClassNames.card)}>
                {hasGrantLoadingError && (
                  <div className={styles.emptyState}>
                    {t('account_center.sessions.third_party_apps_load_failed')}
                  </div>
                )}
                {rows.map((app) => (
                  <GrantRow
                    key={app.applicationId}
                    app={app}
                    isEditable={isEditable}
                    isRemoving={
                      lockRevocations ||
                      (revoking?.type === 'revoke-grant' &&
                        revoking.applicationId === app.applicationId)
                    }
                    onRevoke={(action) => {
                      void handleRevoke(action);
                    }}
                  />
                ))}
                {!hasGrantLoadingError && rows.length === 0 && (
                  <div className={styles.emptyState}>
                    {t('account_center.sessions.no_third_party_apps')}
                  </div>
                )}
              </div>
            </div>
          )}
        </div>
        <PageFooter />
      </div>

      <ConfirmModal
        isOpen={Boolean(revokeTarget)}
        title="account_center.sessions.revoke_session_title"
        confirmText="account_center.sessions.revoke_session"
        confirmButtonType="danger"
        cancelText="action.cancel"
        onConfirm={() => {
          if (revokeTarget) {
            setRevokeTarget(undefined);
            void handleRevoke({ type: 'revoke-session', sessionId: revokeTarget.payload.uid });
          }
        }}
        onCancel={() => {
          setRevokeTarget(undefined);
        }}
      >
        {t('account_center.sessions.revoke_session_description')}
      </ConfirmModal>
    </>
  );
};

export default Sessions;
/* eslint-enable max-lines */
