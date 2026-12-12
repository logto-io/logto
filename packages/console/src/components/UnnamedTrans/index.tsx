import { useTranslation } from 'react-i18next';

import { getLocalizedValue } from '@/utils/string';

type Props = {
  readonly resource: Record<string, string>;
  readonly className?: string;
};

function UnnamedTrans({ resource, className }: Props) {
  const {
    i18n: { languages },
  } = useTranslation();
  const value = getLocalizedValue(resource, languages);

  if (!value) {
    return null;
  }

  return <span className={className}>{value}</span>;
}

export default UnnamedTrans;
