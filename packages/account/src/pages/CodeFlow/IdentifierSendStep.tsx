import Button from '@experience/shared/components/Button';
import SmartInputField, {
  type IdentifierInputValue,
} from '@experience/shared/components/InputFields/SmartInputField';
import { validatePhone } from '@experience/utils/form';
import { emailRegEx } from '@logto/core-kit';
import { SignInIdentifier, type SignInIdentifier as SignInIdentifierType } from '@logto/schemas';
import { type TFuncKey } from 'i18next';
import { useCallback, useContext, type FormEvent } from 'react';
import { Controller, useForm } from 'react-hook-form';
import { useTranslation } from 'react-i18next';

import LoadingContext from '@ac/Providers/LoadingContextProvider/LoadingContext';
import useApi from '@ac/hooks/use-api';
import useErrorHandler from '@ac/hooks/use-error-handler';
import SecondaryPageLayout from '@ac/layouts/SecondaryPageLayout';

import styles from './index.module.scss';

export type IdentifierLabelKey =
  | 'account_center.email_verification.email_label'
  | 'account_center.phone_verification.phone_label';

type Props = {
  readonly identifierType: SignInIdentifierType.Email | SignInIdentifierType.Phone;
  readonly name: string;
  readonly labelKey: IdentifierLabelKey;
  readonly titleKey: TFuncKey;
  readonly descriptionKey: TFuncKey;
  readonly value: string;
  readonly allowedCountryCallingCodes?: readonly string[];
  readonly errorMessage?: string;
  readonly clearErrorMessage?: () => void;
  readonly onCodeSent: (identifier: string, verificationRecordId: string) => void;
  readonly onSendFailed: (errorMessage: string) => void;
  readonly sendCode: (
    accessToken: string,
    identifier: string
  ) => Promise<{
    verificationRecordId: string;
    expiresAt: string;
  }>;
};

type FormFields = {
  identifier: IdentifierInputValue;
};

const IdentifierSendStep = ({
  identifierType,
  name,
  labelKey,
  titleKey,
  descriptionKey,
  value,
  allowedCountryCallingCodes,
  errorMessage,
  clearErrorMessage,
  onCodeSent,
  onSendFailed,
  sendCode,
}: Props) => {
  const { t } = useTranslation();
  const { loading } = useContext(LoadingContext);
  const sendCodeRequest = useApi(sendCode);
  const handleError = useErrorHandler();

  const {
    control,
    clearErrors,
    handleSubmit,
    formState: { errors },
  } = useForm<FormFields>({
    reValidateMode: 'onSubmit',
    defaultValues: {
      identifier: {
        type: identifierType,
        value,
      },
    },
  });

  const handleSend = useCallback(
    async (event?: FormEvent<HTMLFormElement>) => {
      event?.preventDefault();
      clearErrorMessage?.();

      await handleSubmit(async ({ identifier }) => {
        const target = identifier.value.trim();
        const [error, result] = await sendCodeRequest(target);

        if (error) {
          await handleError(error, {
            'guard.invalid_input': async (requestError) => {
              onSendFailed(requestError.message);
            },
          });
          return;
        }

        if (!result) {
          onSendFailed(t('account_center.verification.error_send_failed'));
          return;
        }

        onCodeSent(target, result.verificationRecordId);
      })(event);
    },
    [clearErrorMessage, handleError, handleSubmit, onCodeSent, onSendFailed, sendCodeRequest, t]
  );

  const displayError = errorMessage ?? errors.identifier?.message;

  return (
    <SecondaryPageLayout title={titleKey} description={descriptionKey}>
      <form className={styles.container} onSubmit={handleSend}>
        <Controller
          control={control}
          name="identifier"
          rules={{
            validate: (identifier) => {
              const target = identifier.value.trim();

              if (!target) {
                return t('error.general_required', {
                  types: [
                    identifierType === SignInIdentifier.Email
                      ? t('input.email')
                      : t('input.phone_number'),
                  ],
                });
              }

              if (identifierType === SignInIdentifier.Email && !emailRegEx.test(target)) {
                return t('error.invalid_email');
              }

              if (identifierType === SignInIdentifier.Phone && allowedCountryCallingCodes?.length) {
                const phoneError = validatePhone(target, allowedCountryCallingCodes);

                if (phoneError === 'invalid_phone') {
                  return t('error.invalid_phone');
                }

                if (phoneError === 'phone_number_not_allowed') {
                  return t('error.phone_number_not_allowed');
                }
              }

              return true;
            },
          }}
          render={({ field }) => (
            <SmartInputField
              ref={field.ref}
              // eslint-disable-next-line jsx-a11y/no-autofocus -- Focus identifier input on step mount.
              autoFocus
              className={styles.identifierInput}
              name={name}
              label={t(labelKey)}
              defaultValue={value}
              enabledTypes={[identifierType]}
              allowedCountryCallingCodes={allowedCountryCallingCodes}
              isDanger={Boolean(displayError)}
              errorMessage={displayError}
              onBlur={field.onBlur}
              onChange={(inputValue) => {
                if (inputValue.type === identifierType && inputValue.value !== field.value.value) {
                  field.onChange(inputValue);
                  clearErrors('identifier');
                }
              }}
            />
          )}
        />
        <Button
          title="account_center.code_verification.send"
          type="primary"
          htmlType="submit"
          className={styles.submit}
          isLoading={loading}
        />
      </form>
    </SecondaryPageLayout>
  );
};

export default IdentifierSendStep;
