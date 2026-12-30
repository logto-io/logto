import FormCard from '@/components/FormCard';
import { FormCardsSkeleton } from '@/components/FormCard/Skeleton';
import PageMeta from '@/components/PageMeta';
import FormField from '@/ds-components/FormField';
import useCustomDomain from '@/hooks/use-custom-domain';
import useDefaultDomain from '@/hooks/use-default-domain';
import useDocumentationUrl from '@/hooks/use-documentation-url';

import DefaultDomain from './DefaultDomain';
import MultipleCustomDomainsFormField from './MultipleCustomDomainsFormField';
import styles from './index.module.scss';

function TenantDomainSettings() {
  const { isLoading: isLoadingCustomDomain } = useCustomDomain(true);
  const { isDefaultDomainEnabled, isLoading } = useDefaultDomain();
  const { getDocumentationUrl } = useDocumentationUrl();

  if (isLoadingCustomDomain || isLoading) {
    return <FormCardsSkeleton fieldCounts={[1, 1]} />;
  }

  return (
    <div className={styles.container}>
      <PageMeta titleKey={['tenants.tabs.domains', 'tenants.title']} />
      <FormCard
        title="domain.custom.custom_domain"
        description="domain.custom.custom_domain_description"
        learnMoreLink={{
          href: getDocumentationUrl('docs/recipes/custom-domain'),
          targetBlank: 'noopener',
        }}
      >
        <MultipleCustomDomainsFormField />
      </FormCard>
      <FormCard
        title="domain.default.default_domain"
        description={
          isDefaultDomainEnabled
            ? 'domain.default.default_domain_description'
            : 'domain.default.active_custom_domain_required'
        }
      >
        <FormField title="domain.default.default_domain_field">
          <DefaultDomain />
        </FormField>
      </FormCard>
    </div>
  );
}

export default TenantDomainSettings;
