import type { RouteObject } from 'react-router-dom';

export type ConsoleRoute = RouteObject & {
  /** Loads the code for the sidebar destination without mounting the page. */
  readonly preload?: () => void;
};
