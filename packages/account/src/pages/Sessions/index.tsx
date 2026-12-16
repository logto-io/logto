/* eslint-disable max-lines -- Sessions and third-party grants share their loading and step-up state on this page. */
import classNames from 'classnames';
import { HTTPError } from 'ky';
import { useCallback, useContext, useEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';

import PageContext from '@ac/Providers/PageContextProvider/PageContext';
import AccountPageHeader from '@ac/components/AccountPageHeader';
import ConfirmModal from '@ac/components/ConfirmModal';
import PageFooter from '@ac/components/PageFooter';
import { isDevFeaturesEnabled } from '@ac/constants/env';
import { layoutClassNames } from '@ac/constants/layout';
import { isEditableField } from '@ac/utils/security-page';
import { consumePendingStepUpAction } from '@ac/utils/step-up';

import {
  getSessions,
  revokeSession,
  getGrants,
  revokeGrant,
  revokeApplicationAccess,
  revokeOrganizationAccess,
} from '../../apis/sessions';
import useApi from '../../hooks/use-api';
import useErrorHandler from '../../hooks/use-error-handler';
import useStepUp, { useIdentityProof } from '../../hooks/use-step-up';
import homeStyles from '../Home/index.module.scss';

import GrantRow from './GrantRow';
import SessionRow from './SessionRow';
import styles from './index.module.scss';
import {
  normalizeGrantRows,
  removeRevokedAccess,
  type AccountSession,
  type GrantedAppRow,
  type RevokeAccessAction,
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
  const [grantRows, setGrantRows] = useState<GrantedAppRow[]>();
  const [hasGrantLoadingError, setHasGrantLoadingError] = useState(false);
  const [hasLoaded, setHasLoaded] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [revokeTarget, setRevokeTarget] = useState<AccountSession>();
  const [removingAppId, setRemovingAppId] = useState<string>();
  const handleError = useErrorHandler();
  const isFetchingRef = useRef(false);
  const hasAutoLoadedRef = useRef(false);

  const getSessionsApi = useApi(getSessions, { silent: true });
  const revokeSessionApi = useApi(revokeSession);
  const getGrantsApi = useApi(getGrants, { silent: true });
  const revokeGrantApi = useApi(revokeGrant);
  const revokeApplicationAccessApi = useApi(revokeApplicationAccess);
  const revokeOrganizationAccessApi = useApi(revokeOrganizationAccess);

  const sessionControl = accountCenterSettings?.fields.session;
  const isEditable = isEditableField(sessionControl);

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

  const handleRevokeSession = useCallback(
    async (sessionId: string, isResumed = false) => {
      const [error] = await revokeSessionApi(sessionId);

      if (error) {
        if (await requestStepUp(error, { type: 'revoke-session', sessionId }, { isResumed })) {
          return;
        }

        await handleError(error);

        if (isResumed) {
          // The resumed action owns this page load; reload the list so a failed replay does not
          // leave the page in its Manage state.
          await fetchData(true);
        }
        return;
      }

      if (isResumed) {
        // The confirmed revocation runs once after the step-up, then the list reloads with the
        // elevated token.
        await fetchData(true);
        return;
      }

      setSessions((previous) => previous?.filter((item) => item.payload.uid !== sessionId));
    },
    [fetchData, handleError, requestStepUp, revokeSessionApi]
  );

  const revokeAccess = useCallback(
    async (action: RevokeAccessAction) => {
      switch (action.type) {
        case 'revoke-organization-access': {
          return revokeOrganizationAccessApi(action.applicationId, action.organizationId);
        }
        case 'revoke-application-access': {
          return revokeApplicationAccessApi(action.applicationId);
        }
        case 'revoke-grant': {
          const results = await Promise.all(action.grantIds.map(async (id) => revokeGrantApi(id)));
          return results.find(([error]) => error) ?? [null];
        }
      }
    },
    [revokeApplicationAccessApi, revokeGrantApi, revokeOrganizationAccessApi]
  );

  const handleRevokeAccess = useCallback(
    async (action: RevokeAccessAction, isResumed = false) => {
      // DEV: Incremental organization consent
      if (!isEditable || (!isDevFeaturesEnabled && action.type !== 'revoke-grant')) {
        if (isResumed) {
          await fetchData(true);
        }
        return;
      }

      setRemovingAppId(action.applicationId);
      try {
        if (!isResumed && !(await checkIdentityProof())) {
          await startStepUp(action);
          return;
        }

        const [error] = await revokeAccess(action);
        if (error) {
          if (await requestStepUp(error, action, { isResumed })) {
            return;
          }

          if (error instanceof HTTPError) {
            await handleError(error);
          } else {
            setToast(t('account_center.sessions.revoke_grant_failed'));
          }
        } else if (!isResumed) {
          setGrantRows((previous) => previous && removeRevokedAccess(previous, action));
        }
      } finally {
        setRemovingAppId(undefined);
        if (isResumed) {
          await fetchData(true);
        }
      }
    },
    [
      checkIdentityProof,
      fetchData,
      handleError,
      isEditable,
      requestStepUp,
      revokeAccess,
      setToast,
      startStepUp,
      t,
    ]
  );

  const handleRevoke = useCallback(
    async (session: AccountSession) => {
      const { uid } = session.payload;

      if (await checkIdentityProof()) {
        await handleRevokeSession(uid);
        return;
      }

      await startStepUp({ type: 'revoke-session', sessionId: uid });
    },
    [checkIdentityProof, handleRevokeSession, startStepUp]
  );

  const handleConfirmRevoke = useCallback(async () => {
    if (!revokeTarget) {
      return;
    }
    setRevokeTarget(undefined);
    await handleRevoke(revokeTarget);
  }, [revokeTarget, handleRevoke]);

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

    switch (action.type) {
      case 'load-sessions': {
        void fetchData(true);
        break;
      }
      case 'revoke-session': {
        void handleRevokeSession(action.sessionId, true);
        break;
      }
      case 'revoke-grant':
      case 'revoke-organization-access':
      case 'revoke-application-access': {
        void handleRevokeAccess(action, true);
        break;
      }
    }
  }, [fetchData, handleRevokeAccess, handleRevokeSession]);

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
                    {isLoading || isCheckingIdentityProof || removingAppId ? (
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

          {hasLoaded && (grantRows !== undefined || hasGrantLoadingError) && (
            <div className={classNames(styles.section, layoutClassNames.section)}>
              <div className={classNames(styles.sectionTitle, layoutClassNames.sectionTitle)}>
                {t('account_center.sessions.third_party_apps_title')}
              </div>
              <div className={classNames(styles.card, layoutClassNames.card)}>
                {hasGrantLoadingError ? (
                  <div className={styles.emptyState}>
                    {t('account_center.sessions.third_party_apps_load_failed')}
                  </div>
                ) : grantRows && grantRows.length > 0 ? (
                  grantRows.map((app) => (
                    <GrantRow
                      key={app.applicationId}
                      app={app}
                      isEditable={isEditable}
                      isRemoving={removingAppId === app.applicationId}
                      onRevoke={(action) => {
                        void handleRevokeAccess(action);
                      }}
                    />
                  ))
                ) : (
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
          void handleConfirmRevoke();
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
