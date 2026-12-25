import ClearIcon from '@experience/shared/assets/icons/clear-icon.svg?react';
import Button from '@experience/shared/components/Button';
import IconButton from '@experience/shared/components/IconButton';
import InputField from '@experience/shared/components/InputFields/InputField';
import { useCallback, useState, type FormEvent, type ReactNode } from 'react';
import { Controller, useForm } from 'react-hook-form';
import { useTranslation } from 'react-i18next';

import PasswordIdentifierInput from '../PasswordIdentifierInput';

import TogglePassword from './TogglePassword';
import styles from './index.module.scss';

type Props = {
  readonly className?: string;
  // eslint-disable-next-line react/boolean-prop-naming -- Mirrors native HTML `autoFocus` attribute name.
  readonly autoFocus?: boolean;
  readonly onSubmit: (password: string) => Promise<void>;
  /** Error message for the password field (e.g. password policy errors) */
  readonly errorMessage?: string;
  readonly clearErrorMessage?: () => void;
  readonly maxLength?: number;
  readonly beforeFields?: ReactNode;
};

type FormFields = {
  newPassword: string;
  confirmPassword: string;
};

const SetPassword = ({
  className,
  autoFocus,
  onSubmit,
  errorMessage,
  clearErrorMessage,
  maxLength,
  beforeFields,
}: Props) => {
  const { t } = useTranslation();
  const [showPassword, setShowPassword] = useState(false);
  const {
    control,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<FormFields>({
    reValidateMode: 'onSubmit',
    defaultValues: {
      newPassword: '',
      confirmPassword: '',
    },
  });

  const handleFormSubmit = useCallback(
    async (event?: FormEvent<HTMLFormElement>) => {
      event?.preventDefault();
      clearErrorMessage?.();

      await handleSubmit(async ({ newPassword }) => {
        await onSubmit(newPassword);
      })(event);
    },
    [clearErrorMessage, handleSubmit, onSubmit]
  );

  const newPasswordErrorMessage = errorMessage ?? errors.newPassword?.message;

  return (
    <form className={className ?? styles.form} onSubmit={handleFormSubmit}>
      {beforeFields}
      <PasswordIdentifierInput />
      <Controller
        control={control}
        name="newPassword"
        rules={{
          required: t('error.password_required'),
        }}
        render={({ field }) => (
          <InputField
            {...field}
            className={styles.inputField}
            id="new-password"
            type={showPassword ? 'text' : 'password'}
            autoComplete="new-password"
            label={t('input.password')}
            // eslint-disable-next-line jsx-a11y/no-autofocus -- Forward caller-controlled autofocus on password entry.
            autoFocus={autoFocus}
            maxLength={maxLength}
            isDanger={Boolean(newPasswordErrorMessage)}
            errorMessage={newPasswordErrorMessage}
            isSuffixFocusVisible={Boolean(field.value)}
            suffix={
              <IconButton
                aria-label={t('action.clear')}
                onClick={() => {
                  field.onChange('');
                }}
              >
                <ClearIcon />
              </IconButton>
            }
          />
        )}
      />

      <Controller
        control={control}
        name="confirmPassword"
        rules={{
          validate: (value, formValues) => {
            if (!formValues.newPassword) {
              return true;
            }

            if (!value) {
              return t('error.password_required');
            }

            return value === formValues.newPassword || t('error.passwords_do_not_match');
          },
        }}
        render={({ field }) => (
          <InputField
            {...field}
            className={styles.inputField}
            id="confirm-password"
            type={showPassword ? 'text' : 'password'}
            autoComplete="new-password"
            label={t('input.confirm_password')}
            maxLength={maxLength}
            isDanger={Boolean(errors.confirmPassword)}
            errorMessage={errors.confirmPassword?.message}
            isSuffixFocusVisible={Boolean(field.value)}
            suffix={
              <IconButton
                aria-label={t('action.clear')}
                onClick={() => {
                  field.onChange('');
                }}
              >
                <ClearIcon />
              </IconButton>
            }
          />
        )}
      />

      <TogglePassword isChecked={showPassword} onChange={setShowPassword} />

      <Button
        name="submit"
        title="action.save_password"
        htmlType="submit"
        isLoading={isSubmitting}
      />
    </form>
  );
};

export default SetPassword;
