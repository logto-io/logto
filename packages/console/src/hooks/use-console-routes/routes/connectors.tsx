import { Navigate } from 'react-router-dom';
import { safeLazy } from 'react-safe-lazy';

import { createLazyComponent } from '@/components/LazyComponent';
import { TablePageSkeleton } from '@/components/PageSkeleton';
import { ConnectorsTabs } from '@/consts';

import type { ConsoleRoute } from '../types';

const Connectors = createLazyComponent(
  <TablePageSkeleton
    hasTabs
    title="connectors.title"
    subtitle="connectors.subtitle"
    columnSpans={[6, 9, 1]}
  />
)(async () => import('@/pages/Connectors'));
const ConnectorDetails = safeLazy(async () => import('@/pages/ConnectorDetails'));

export const connectors: ConsoleRoute = {
  path: 'connectors',
  preload: Connectors.preload,
  children: [
    { index: true, element: <Navigate replace to={ConnectorsTabs.Passwordless} /> },
    { path: ':tab', element: <Connectors /> },
    { path: ':tab/create/:createType', element: <Connectors /> },
    { path: ':tab/guide/:factoryId', element: <Connectors /> },
    { path: ':tab/:connectorId/:connectorTab?', element: <ConnectorDetails /> },
  ],
};
