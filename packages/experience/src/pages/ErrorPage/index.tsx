import { Theme } from '@logto/schemas';
import type { TFuncKey } from 'i18next';
import { useContext } from 'react';
import { type To } from 'react-router-dom';

import StaticPageLayout from '@/Layout/StaticPageLayout';
import PageContext from '@/Providers/PageContextProvider/PageContext';
import EmptyStateDark from '@/assets/icons/empty-state-dark.svg?react';
import EmptyState from '@/assets/icons/empty-state.svg?react';
import useNavigateWithPreservedSearchParams from '@/hooks/use-navigate-with-preserved-search-params';
import Button from '@/shared/components/Button';
import DynamicT from '@/shared/components/DynamicT';
import NavBar from '@/shared/components/NavBar';
import PageMeta from '@/shared/components/PageMeta';

import SupportInfo from './SupportInfo';
import styles from './index.module.scss';

type ActionProps = {
  readonly title: TFuncKey;
  readonly to?: To;
  readonly replace?: boolean;
  readonly isLoading?: boolean;
  readonly onClick?: () => void;
};

type Props = {
  readonly title?: TFuncKey;
  readonly message?: TFuncKey;
  readonly rawMessage?: string;
  readonly isNavbarHidden?: boolean;
  readonly primaryAction?: ActionProps;
  readonly secondaryAction?: ActionProps;
};

const ErrorPage = ({
  title = 'description.not_found',
  message,
  rawMessage,
  isNavbarHidden,
  primaryAction,
  secondaryAction,
}: Props) => {
  const { theme } = useContext(PageContext);
  const navigate = useNavigateWithPreservedSearchParams();
  const errorMessage = Boolean(rawMessage ?? message);

  const handleActionClick = (action: ActionProps) => {
    if (action.onClick) {
      action.onClick();
      return;
    }

    if (action.to) {
      navigate(action.to, { replace: action.replace });
    }
  };

  return (
    <StaticPageLayout>
      <PageMeta titleKey={title} />
      {history.length > 1 && (
        <NavBar
          isHidden={isNavbarHidden}
          onBack={() => {
            navigate(-1);
          }}
        />
      )}
      <div className={styles.container}>
        {theme === Theme.Light ? <EmptyState /> : <EmptyStateDark />}
        <div className={styles.title}>
          <DynamicT forKey={title} />
        </div>
        {errorMessage && (
          <div className={styles.message}>{rawMessage ?? <DynamicT forKey={message} />}</div>
        )}
        <SupportInfo />
        {(primaryAction ?? secondaryAction) && (
          <div className={styles.actions}>
            {primaryAction && (
              <Button
                className={styles.actionButton}
                title={primaryAction.title}
                isLoading={primaryAction.isLoading}
                onClick={() => {
                  handleActionClick(primaryAction);
                }}
              />
            )}
            {secondaryAction && (
              <Button
                className={styles.actionButton}
                type="secondary"
                title={secondaryAction.title}
                isLoading={secondaryAction.isLoading}
                onClick={() => {
                  handleActionClick(secondaryAction);
                }}
              />
            )}
          </div>
        )}
      </div>
    </StaticPageLayout>
  );
};

export default ErrorPage;
