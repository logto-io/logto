import { type ProductUpdateItem } from '@/hooks/use-product-updates';

export const groupUpdatesByDay = (updates: readonly ProductUpdateItem[]) => {
  const groups = new Map<
    string,
    { publishedDate: string; items: Array<ProductUpdateItem & { position: number }> }
  >();

  for (const [index, update] of updates.entries()) {
    const day = new Date(update.publishedDate).toDateString();
    const group = groups.get(day);
    // Positions are one-based across the entire list, not within each day.
    groups.set(day, {
      publishedDate: group?.publishedDate ?? update.publishedDate,
      items: [...(group?.items ?? []), { ...update, position: index + 1 }],
    });
  }

  return Array.from(groups.values());
};

const isSameLocalDate = (left: Date, right: Date) =>
  left.getFullYear() === right.getFullYear() &&
  left.getMonth() === right.getMonth() &&
  left.getDate() === right.getDate();

export const formatPublishedDate = (
  publishedDate: string,
  locale: string,
  todayLabel: string,
  now: Date = new Date()
): string => {
  const parsed = new Date(publishedDate);

  if (Number.isNaN(parsed.getTime())) {
    return '';
  }

  if (isSameLocalDate(parsed, now)) {
    return todayLabel;
  }

  const isSameYear = parsed.getFullYear() === now.getFullYear();

  try {
    return new Intl.DateTimeFormat(locale, {
      month: 'long',
      day: 'numeric',
      ...(isSameYear ? {} : { year: 'numeric' }),
    }).format(parsed);
  } catch {
    return new Intl.DateTimeFormat('en', {
      month: 'long',
      day: 'numeric',
      ...(isSameYear ? {} : { year: 'numeric' }),
    }).format(parsed);
  }
};

export const formatFullPublishedDate = (publishedDate: string, locale: string): string => {
  const parsed = new Date(publishedDate);

  if (Number.isNaN(parsed.getTime())) {
    return '';
  }

  try {
    return new Intl.DateTimeFormat(locale, { dateStyle: 'medium' }).format(parsed);
  } catch {
    return new Intl.DateTimeFormat('en', { dateStyle: 'medium' }).format(parsed);
  }
};
