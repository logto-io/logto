import DynamicT from '@/ds-components/DynamicT';
import InlineNotification from '@/ds-components/InlineNotification';

import styles from './index.module.scss';

function EmailSyncWarning() {
  return (
    <InlineNotification severity="alert" className={styles.emailSyncWarning}>
      <DynamicT forKey="connector_details.email_sync_warning" />
    </InlineNotification>
  );
}

export default EmailSyncWarning;
