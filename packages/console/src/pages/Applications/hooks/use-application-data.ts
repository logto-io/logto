import { type Application } from '@logto/schemas';
import { type Optional } from '@silverhand/essentials';
import { useCallback, useEffect, useMemo, useState } from 'react';
import useSWR from 'swr';

import { defaultPageSize } from '@/consts';
import { isCloud } from '@/consts/env';
import { type RequestError } from '@/hooks/use-api';
import useDynamicApp from '@/hooks/use-dynamic-app';
import useSearchParametersWatcher from '@/hooks/use-search-parameters-watcher';
import { dynamicAppRow, type ApplicationListRow } from '@/types/applications';
import { buildUrl } from '@/utils/url';

import { getApplicationFilters, getApplicationTypes, shouldListDynamicApp } from '../utils';

const pageSize = defaultPageSize;
const applicationsEndpoint = 'api/applications';

/**
 * @typeof {Object} ApplicationData
 *
 * @property data - The application data of the current active tab, returned from useSWR.
 * @property error - The request error of the current active tab returned from useSWR.
 * @property mutate - The mutate function of the current active tab returned from useSWR.
 * @property pagination - The pagination data of the current active tab. It contains the current page and page size.
 * @property paginationRecords - Returns the global pagination records of the first party and third party applications.
 *    This is used to keep track of the pagination when switching between tabs by passing the page records to the tab navigation.
 * @property updatePagination - The function to update the pagination of the current active tab.
 */

/**
 * This hook is used to keep track of the first party and third party applications data with pagination.
 *
 * @param isThirdParty
 * @returns {ApplicationData}
 */

const useApplicationsData = (isThirdParty = false) => {
  const [{ page, keyword: rawKeyword, type }, updateSearchParameters] = useSearchParametersWatcher({
    page: 1,
    keyword: '',
    type: '',
  });

  const keyword = rawKeyword.trim();
  const types = useMemo(
    () => getApplicationTypes({ isCloud, isThirdPartyTab: isThirdParty }),
    [isThirdParty]
  );
  const filters = useMemo(
    () => getApplicationFilters(keyword, type, types),
    [keyword, type, types]
  );
  const isFiltered = Boolean(filters.search ?? filters.types);
  const updateFilters = (changes: { keyword?: string; type?: string }) => {
    updateSearchParameters({
      ...changes,
      ...(changes.keyword !== undefined && { keyword: changes.keyword.trim() }),
      page: 1,
    });
  };

  const [lastFirstPartyPage, setLastFirstPartyPage] = useState(isThirdParty ? 1 : page);

  const [lastThirdPartyPage, setLastThirdPartyPage] = useState(isThirdParty ? page : 1);

  const firstPartyApplicationPage = isThirdParty ? lastFirstPartyPage : page;
  const thirdPartyApplicationPage = isThirdParty ? page : lastThirdPartyPage;

  const updatePagination = useCallback(
    (page: number) => {
      updateSearchParameters({ page });
    },
    [updateSearchParameters]
  );

  useEffect(() => {
    // Update the pagination records based on the current active tab.
    if (isThirdParty) {
      setLastThirdPartyPage(page);
    } else {
      setLastFirstPartyPage(page);
    }
  }, [page, isThirdParty]);

  const firstPartyApplicationsFetchUrl = useMemo(
    () =>
      buildUrl(applicationsEndpoint, {
        page: String(firstPartyApplicationPage),
        page_size: String(pageSize),
        isThirdParty: 'false',
        ...filters,
      }),
    [firstPartyApplicationPage, filters]
  );

  const thirdPartyApplicationsFetchUrl = useMemo(
    () =>
      buildUrl(applicationsEndpoint, {
        page: String(thirdPartyApplicationPage),
        page_size: String(pageSize),
        isThirdParty: 'true',
        ...filters,
      }),
    [thirdPartyApplicationPage, filters]
  );

  const firstPartyApplicationsData = useSWR<[Application[], number], RequestError>(
    isThirdParty && isFiltered ? null : firstPartyApplicationsFetchUrl
  );

  const thirdPartyApplicationsData = useSWR<[Application[], number], RequestError>(
    !isThirdParty && isFiltered ? null : thirdPartyApplicationsFetchUrl
  );

  const { data, ...applicationsData } = isThirdParty
    ? thirdPartyApplicationsData
    : firstPartyApplicationsData;

  const { enabled: isDynamicAppEnabled } = useDynamicApp(isThirdParty);
  /** The dynamic app is not part of the total count, it is prepended to the listed page. */
  const hasDynamicAppRow =
    !isFiltered &&
    shouldListDynamicApp({
      isThirdPartyTab: isThirdParty,
      isDynamicAppEnabled,
      page,
    });

  const rows = useMemo((): Optional<[ApplicationListRow[], number]> => {
    if (!data) {
      return;
    }

    const [applications, totalCount] = data;

    return [hasDynamicAppRow ? [dynamicAppRow, ...applications] : applications, totalCount];
  }, [data, hasDynamicAppRow]);

  return {
    ...applicationsData,
    data: rows,
    pagination: {
      page,
      pageSize,
    },
    paginationRecords: {
      firstPartyApplicationPage,
      thirdPartyApplicationPage,
    },
    updatePagination,
    keyword,
    types,
    type: filters.types,
    isFiltered,
    updateFilters,
  };
};

export default useApplicationsData;
