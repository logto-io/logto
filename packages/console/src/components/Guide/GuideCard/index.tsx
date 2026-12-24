import { type AdminConsoleKey } from '@logto/phrases';
import { Theme } from '@logto/schemas';
import { onKeyDownHandler } from '@logto/shared/a11y';
import classNames from 'classnames';
import { type ReactNode, Suspense, useCallback } from 'react';

import { type Guide, type GuideMetadata } from '@/assets/docs/guides/types';
import { BetaTag } from '@/components/FeatureTag';
import Button from '@/ds-components/Button';
import Skeleton from '@/ds-components/Skeleton';
import useCurrentTenantScopes from '@/hooks/use-current-tenant-scopes';
import useTheme from '@/hooks/use-theme';
import { dynamicAppGuideId } from '@/types/applications';

import styles from './index.module.scss';

export type SelectedGuide = {
  id: Guide['id'];
  metadata: GuideMetadata;
};

type Props = {
  readonly data: Guide;
  readonly onClick: (data: SelectedGuide) => void;
  readonly hasBorder?: boolean;
  readonly hasButton?: boolean;
  readonly paywallTag?: ReactNode;
  readonly isBeta?: boolean;
};

const getButtonText = (id: Guide['id'], target: GuideMetadata['target']): AdminConsoleKey => {
  if (id === dynamicAppGuideId) {
    return 'general.enable';
  }

  return target === 'API' ? 'guide.get_started' : 'guide.start_building';
};

function GuideCard({ data, onClick, hasBorder, hasButton, paywallTag, isBeta }: Props) {
  const { id, Logo, DarkLogo, metadata } = data;

  const { target, name, description } = metadata;
  const buttonText = getButtonText(id, target);
  const theme = useTheme();
  const {
    access: { isReadOnly },
  } = useCurrentTenantScopes();
  const hasTags = Boolean(paywallTag) || Boolean(isBeta);

  const handleClick = useCallback(() => {
    onClick({ id, metadata });
  }, [onClick, id, metadata]);

  return (
    <div
      className={classNames(
        styles.card,
        hasBorder && styles.hasBorder,
        hasButton && styles.hasButton
      )}
      {...(!hasButton && {
        tabIndex: 0,
        role: 'button',
        onKeyDown: onKeyDownHandler(handleClick),
        onClick: handleClick,
      })}
    >
      <div className={styles.header}>
        <Suspense fallback={<Skeleton className={styles.logoSkeleton} />}>
          <div className={styles.logo}>
            {theme === Theme.Dark && DarkLogo ? <DarkLogo /> : <Logo />}
          </div>
        </Suspense>
        <div className={styles.infoWrapper}>
          <div className={styles.flexRow}>
            <div className={styles.name}>{name}</div>
            {hasTags && (
              <div className={styles.tagWrapper}>
                {paywallTag}
                {isBeta && <BetaTag />}
              </div>
            )}
          </div>
          <div className={styles.description} title={description}>
            {description}
          </div>
        </div>
      </div>
      {hasButton && !isReadOnly && <Button title={buttonText} size="small" onClick={handleClick} />}
    </div>
  );
}

export default GuideCard;
