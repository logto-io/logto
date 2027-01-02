import type { NavigateFunction } from 'react-router-dom';

import { securityRoute, socialSuccessRoute } from '@ac/constants/routes';

import { getAccountCenterInternalRoute } from './account-center-internal-route';
import { accountStorage, sessionStorage } from './session-storage';

type FinalizeSocialFlowSuccessParameters = {
  connectorId: string;
  successMessage?: string;
  refreshUserInfo: () => Promise<void>;
  setToast?: (message: string) => void;
  navigate: NavigateFunction;
};

type FinalizeSocialFlowFailureParameters = {
  connectorId?: string;
  clearFlowRecord?: boolean;
  message: string;
  setToast: (message: string) => void;
  navigate: NavigateFunction;
};

const navigateToSecurity = (navigate: NavigateFunction) => {
  const pendingReturn = sessionStorage.getPendingReturn();

  if (pendingReturn) {
    sessionStorage.clearPendingReturn();
    const internalRoute = getAccountCenterInternalRoute(pendingReturn);

    if (internalRoute) {
      void navigate(internalRoute, { replace: true });
      return;
    }

    window.location.assign(pendingReturn);
    return;
  }

  void navigate(securityRoute, { replace: true });
};

export const finalizeSocialFlowSuccess = async ({
  connectorId,
  successMessage,
  refreshUserInfo,
  setToast,
  navigate,
}: FinalizeSocialFlowSuccessParameters) => {
  accountStorage.socialFlow.clear(connectorId);
  await refreshUserInfo();
  if (successMessage && setToast) {
    setToast(successMessage);
  }
  void navigate(socialSuccessRoute, { replace: true });
};

export const finalizeSocialFlowFailure = ({
  connectorId,
  clearFlowRecord = false,
  message,
  setToast,
  navigate,
}: FinalizeSocialFlowFailureParameters) => {
  if (connectorId && clearFlowRecord) {
    accountStorage.socialFlow.clear(connectorId);
  }

  setToast(message);
  navigateToSecurity(navigate);
};
