import { conditional, trySafe, type Nullable } from '@silverhand/essentials';

import { searchKeys } from './search-parameters';

export const getTermsUrl = (href?: Nullable<string>, language?: string) => {
  if (!href || !language) {
    return conditional(href);
  }

  const url = trySafe(() => new URL(href));
  if (!url || url.searchParams.has(searchKeys.uiLocales)) {
    return href;
  }

  const parameter = `${searchKeys.uiLocales}=${encodeURIComponent(language)}`;
  // eslint-disable-next-line @silverhand/fp/no-mutation -- This local URL preserves query encoding when assigned directly.
  url.search = url.search ? `${url.search}&${parameter}` : parameter;

  return url.href;
};
