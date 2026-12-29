import { maxTestIdentifiers, type TestIdentifiersConfig } from '@logto/schemas';
import { endOfDay, startOfDay } from 'date-fns';
import { Controller, useFieldArray, useForm } from 'react-hook-form';
import { toast } from 'react-hot-toast';
import { useTranslation } from 'react-i18next';

import CirclePlus from '@/assets/icons/circle-plus.svg?react';
import Minus from '@/assets/icons/minus.svg?react';
import DetailsForm from '@/components/DetailsForm';
import FormCard from '@/components/FormCard';
import UnsavedChangesAlertModal from '@/components/UnsavedChangesAlertModal';
import Button from '@/ds-components/Button';
import DatePicker from '@/ds-components/DatePicker';
import FormField from '@/ds-components/FormField';
import IconButton from '@/ds-components/IconButton';
import InlineNotification from '@/ds-components/InlineNotification';
import TextInput from '@/ds-components/TextInput';
import useApi from '@/hooks/use-api';
import { trySubmitSafe } from '@/utils/form';

import {
  isDuplicateIdentifier,
  isValidIdentifier,
  testIdentifiersFormParser,
  type TestIdentifiersFormData,
} from '../utils';

import styles from './index.module.scss';

type Props = {
  readonly data: TestIdentifiersConfig;
  readonly onUpdated: (data: TestIdentifiersConfig) => void;
};

function TestIdentifiersForm({ data, onUpdated }: Props) {
  const { t } = useTranslation(undefined, { keyPrefix: 'admin_console' });
  const api = useApi();
  const {
    control,
    register,
    reset,
    getValues,
    handleSubmit,
    formState: { isDirty, isSubmitting, errors },
  } = useForm<TestIdentifiersFormData>({
    defaultValues: testIdentifiersFormParser.fromConfig(data),
  });
  const { fields, append, remove } = useFieldArray({ control, name: 'identifiers' });

  const validateIdentifier = (index: number) => (value: string) => {
    if (!isValidIdentifier(value)) {
      return t('security.test_identifiers.identifier_error');
    }

    return (
      !isDuplicateIdentifier(getValues('identifiers'), index) ||
      t('security.test_identifiers.duplicate_error')
    );
  };

  const onSubmit = handleSubmit(
    trySubmitSafe(async (formData: TestIdentifiersFormData) => {
      if (isSubmitting) {
        return;
      }

      const updated = await api
        .put('api/configs/test-identifiers', {
          json: testIdentifiersFormParser.toConfig(formData),
        })
        .json<TestIdentifiersConfig>();

      reset(testIdentifiersFormParser.fromConfig(updated));
      onUpdated(updated);
      toast.success(t('general.saved'));
    })
  );

  return (
    <>
      <DetailsForm
        isDirty={isDirty}
        isSubmitting={isSubmitting}
        onSubmit={onSubmit}
        onDiscard={reset}
      >
        <FormCard
          title="security.tabs.test_identifiers"
          description="security.test_identifiers.description"
        >
          <InlineNotification severity="alert" className={styles.warning}>
            {t('security.test_identifiers.warning')}
          </InlineNotification>
          <FormField title="security.tabs.test_identifiers">
            {fields.map(({ id }, index) => {
              const rowErrors = errors.identifiers?.[index];

              return (
                <div key={id} className={styles.row}>
                  <div className={styles.inputs}>
                    <TextInput
                      className={styles.identifier}
                      placeholder={t('security.test_identifiers.identifier')}
                      aria-label={t('security.test_identifiers.identifier')}
                      error={Boolean(rowErrors?.identifier)}
                      {...register(`identifiers.${index}.identifier`, {
                        validate: validateIdentifier(index),
                      })}
                    />
                    <TextInput
                      className={styles.code}
                      placeholder={t('security.test_identifiers.code')}
                      aria-label={t('security.test_identifiers.code')}
                      inputMode="numeric"
                      maxLength={6}
                      error={Boolean(rowErrors?.code)}
                      {...register(`identifiers.${index}.code`, {
                        validate: (value) =>
                          /^\d{6}$/.test(value) || t('security.test_identifiers.code_error'),
                      })}
                    />
                    <Controller
                      name={`identifiers.${index}.expiresAt`}
                      control={control}
                      render={({ field: { value, onChange } }) => (
                        <DatePicker
                          className={styles.expiresAt}
                          value={value === undefined ? undefined : new Date(value)}
                          min={startOfDay(new Date())}
                          placeholder={t('security.test_identifiers.expires_at')}
                          ariaLabel={t('security.test_identifiers.expires_at')}
                          clearLabel={t('general.clear')}
                          onChange={(date) => {
                            // The code can be used until the end of the selected day.
                            onChange(date && endOfDay(date).getTime());
                          }}
                        />
                      )}
                    />
                    <IconButton
                      aria-label={t('general.remove')}
                      onClick={() => {
                        remove(index);
                      }}
                    >
                      <Minus />
                    </IconButton>
                  </div>
                  {rowErrors?.identifier && (
                    <div role="alert" className={styles.error}>
                      {rowErrors.identifier.message}
                    </div>
                  )}
                  {rowErrors?.code && (
                    <div role="alert" className={styles.error}>
                      {rowErrors.code.message}
                    </div>
                  )}
                </div>
              );
            })}
            <Button
              size="small"
              type="text"
              title="security.test_identifiers.add"
              icon={<CirclePlus />}
              disabled={fields.length >= maxTestIdentifiers}
              onClick={() => {
                append({ identifier: '', code: '' });
              }}
            />
          </FormField>
        </FormCard>
      </DetailsForm>
      <UnsavedChangesAlertModal hasUnsavedChanges={isDirty} />
    </>
  );
}

export default TestIdentifiersForm;
