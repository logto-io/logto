import { Navigate } from 'react-router-dom';
import { safeLazy } from 'react-safe-lazy';

import { isDevFeaturesEnabled } from '@/consts/env';
import Security, { PasswordPolicy } from '@/pages/Security';
import { SecurityTabs } from '@/pages/Security/types';

import type { ConsoleRoute } from '../types';

const CaptchaDetails = safeLazy(async () => import('@/pages/CaptchaDetails'));

export const security: ConsoleRoute = {
  path: 'security',
  preload: PasswordPolicy.preload,
  children: [
    { index: true, element: <Navigate replace to={SecurityTabs.PasswordPolicy} /> },
    { path: SecurityTabs.Captcha, element: <Security tab={SecurityTabs.Captcha} /> },
    {
      path: `${SecurityTabs.Captcha}/guide/:guideId`,
      element: <Security tab={SecurityTabs.Captcha} />,
    },
    {
      path: `${SecurityTabs.Captcha}/details`,
      element: <CaptchaDetails />,
    },
    {
      path: SecurityTabs.PasswordPolicy,
      element: <Security tab={SecurityTabs.PasswordPolicy} />,
    },
    {
      path: SecurityTabs.General,
      element: <Security tab={SecurityTabs.General} />,
    },
    {
      path: SecurityTabs.Blocklist,
      element: <Security tab={SecurityTabs.Blocklist} />,
    },
    // Test identifiers
    ...(isDevFeaturesEnabled
      ? [
          {
            path: SecurityTabs.TestIdentifiers,
            element: <Security tab={SecurityTabs.TestIdentifiers} />,
          },
        ]
      : []),
  ],
};
