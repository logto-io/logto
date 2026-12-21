import classNames from 'classnames';
import { type KeyboardEvent, useMemo, useRef } from 'react';
import { useTranslation } from 'react-i18next';

import CloseIcon from '@/assets/icons/close.svg?react';
import ExternalLinkIcon from '@/assets/icons/external-link.svg?react';
import { type ProductUpdateItem } from '@/hooks/use-product-updates';

import styles from './index.module.scss';
import { formatFullPublishedDate, formatPublishedDate, groupUpdatesByDay } from './utils';

type Props = {
  readonly unreadItems: readonly ProductUpdateItem[];
  readonly allUpdatesUrl?: string;
  readonly onOpen: (id: string, position: number) => void;
  readonly onClose: (reason: 'dismiss' | 'all_updates') => void;
};

export default function ProductUpdatesPopover({
  unreadItems,
  allUpdatesUrl,
  onOpen,
  onClose,
}: Props) {
  const { t, i18n } = useTranslation(undefined, { keyPrefix: 'admin_console' });
  const locale = i18n.language || 'en';
  const dismissLabel = t('product_updates.dismiss');
  // Keep rows and their positions stable until this popover closes, even after a click.
  const { current: initialItems } = useRef(unreadItems);
  const groups = useMemo(() => groupUpdatesByDay(initialItems), [initialItems]);
  const unreadIds = new Set(unreadItems.map(({ id }) => id));

  const handleKeyDown = (event: KeyboardEvent<HTMLElement>) => {
    if (event.key === 'Escape') {
      event.preventDefault();
      onClose('dismiss');
    }
  };

  return (
    <section aria-label={t('product_updates.title')} className={styles.container}>
      <header className={styles.header}>
        <h2>{t('product_updates.title')}</h2>
        <output aria-label={t('product_updates.unread')} className={styles.count}>
          {unreadItems.length.toLocaleString(locale)}
        </output>
        <button
          type="button"
          aria-label={dismissLabel}
          title={dismissLabel}
          className={styles.closeButton}
          onClick={() => {
            onClose('dismiss');
          }}
          onKeyDown={handleKeyDown}
        >
          <CloseIcon aria-hidden="true" />
        </button>
      </header>
      <div className={styles.entries}>
        {groups.map(({ publishedDate, items }) => (
          <div key={publishedDate} className={styles.group}>
            <h3 className={styles.date}>
              <time dateTime={publishedDate} title={formatFullPublishedDate(publishedDate, locale)}>
                {formatPublishedDate(publishedDate, locale, t('general.today'))}
              </time>
            </h3>
            <ul>
              {items.map(({ id, title, summary, url, position }) => (
                <li key={id}>
                  <a
                    href={url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className={classNames(styles.entry, !unreadIds.has(id) && styles.read)}
                    onClick={() => {
                      onOpen(id, position);
                    }}
                    onKeyDown={handleKeyDown}
                  >
                    <span className={styles.title}>{title}</span>
                    {summary && <span className={styles.summary}>{summary}</span>}
                  </a>
                </li>
              ))}
            </ul>
          </div>
        ))}
      </div>
      {allUpdatesUrl && (
        <footer className={styles.footer}>
          <a
            href={allUpdatesUrl}
            target="_blank"
            rel="noopener noreferrer"
            onClick={() => {
              onClose('all_updates');
            }}
            onKeyDown={handleKeyDown}
          >
            {t('product_updates.all_updates')}
            <ExternalLinkIcon aria-hidden="true" />
          </a>
        </footer>
      )}
    </section>
  );
}
