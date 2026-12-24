import { Navigate } from 'react-router-dom';
import { safeLazy } from 'react-safe-lazy';

import { createLazyComponent } from '@/components/LazyComponent';
import Skeleton from '@/pages/SignInExperience/Skeleton';
import { SignInExperienceTab } from '@/pages/SignInExperience/types';

import type { ConsoleRoute } from '../types';

const SignInExperience = createLazyComponent(<Skeleton />)(
  async () => import('@/pages/SignInExperience')
);
const ProfileFieldDetails = safeLazy(
  async () => import('@/pages/SignInExperience/PageContent/CollectUserProfile/ProfileFieldDetails')
);

export const signInExperience: ConsoleRoute = {
  path: 'sign-in-experience',
  preload: SignInExperience.preload,
  children: [
    { index: true, element: <Navigate replace to={SignInExperienceTab.Branding} /> },
    { path: 'collect-user-profile/fields/:fieldName', element: <ProfileFieldDetails /> },
    { path: ':tab/*', element: <SignInExperience /> },
  ],
};
