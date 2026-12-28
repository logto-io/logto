import { useEffect } from 'react';

import type { Props as PaginationProps } from '../Pagination';

/**
 * Go to the last page when the current one no longer exists, e.g. after its only row is deleted.
 *
 * @param isEmpty Whether the current page has loaded without any rows.
 */
const usePageCorrection = (isEmpty: boolean, pagination?: PaginationProps) => {
  const { page = 1, pageSize = 1, totalCount = 0, isTotalCountCapped, onChange } = pagination ?? {};
  const lastPage = Math.ceil(totalCount / pageSize);
  const isPastLastPage = isEmpty && !isTotalCountCapped && lastPage > 0 && page > lastPage;

  useEffect(() => {
    if (isPastLastPage) {
      onChange?.(lastPage, { replace: true });
    }
  }, [isPastLastPage, lastPage, onChange]);
};

export default usePageCorrection;
