import { type SignInMethodHint, signInMethodHintGuard } from '@logto/schemas';
import { type Nullable, trySafe } from '@silverhand/essentials';

import { searchKeys } from '@/shared/utils/search-parameters';

const getStorageKey = () => {
  const appId = sessionStorage.getItem(searchKeys.appId);
  return appId && `logto:last-sign-in-method:${appId}`;
};

export const getLastSignInMethod = () =>
  trySafe(() => {
    const key = getStorageKey();
    const value = key && localStorage.getItem(key);
    return value ? signInMethodHintGuard.parse(JSON.parse(value)) : undefined;
  });

/** Storage may be blocked or full. A hint must never prevent the sign-in redirect. */
export const saveLastSignInMethod = (method: Nullable<SignInMethodHint>) => {
  trySafe(() => {
    const key = getStorageKey();
    if (!key) {
      return;
    }

    if (method === null) {
      localStorage.removeItem(key);
      return;
    }

    localStorage.setItem(key, JSON.stringify(signInMethodHintGuard.parse(method)));
  });
};
