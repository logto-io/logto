import { useCallback } from 'react';
import { toast } from 'react-hot-toast';
import { useTranslation } from 'react-i18next';

const copyToastId = 'copy-to-clipboard';

const useCopyToClipboard = () => {
  const { t } = useTranslation(undefined, { keyPrefix: 'admin_console.general' });

  return useCallback(
    async (value: string, successMessage?: string) => {
      try {
        await navigator.clipboard.writeText(value);
      } catch {
        toast.error(t('copy_failed'), { id: copyToastId });
        return false;
      }

      if (successMessage) {
        toast.success(successMessage, { id: copyToastId });
      } else {
        toast.remove(copyToastId);
      }

      return true;
    },
    [t]
  );
};

export default useCopyToClipboard;
