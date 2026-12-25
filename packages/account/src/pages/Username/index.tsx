import ClearIcon from '@experience/shared/assets/icons/clear-icon.svg?react';
import Button from '@experience/shared/components/Button';
import IconButton from '@experience/shared/components/IconButton';
import InputField from '@experience/shared/components/InputFields/InputField';
import { buildUsernamePolicyDescription } from '@experience/shared/utils/username-policy-description';
import { validateUsername } from '@experience/shared/utils/validate-username';
import { AccountCenterControlValue } from '@logto/schemas';
import { useContext, useMemo } from 'react';
import { Controller, useForm } from 'react-hook-form';
import { useTranslation } from 'react-i18next';
import { useNavigate } from 'react-router-dom';

import LoadingContext from '@ac/Providers/LoadingContextProvider/LoadingContext';
import PageContext from '@ac/Providers/PageContextProvider/PageContext';
import { updateUsername } from '@ac/apis/account';
import ErrorPage from '@ac/components/ErrorPage';
import StepUpEntryFallback from '@ac/components/StepUpEntryFallback';
import { usernameSuccessRoute } from '@ac/constants/routes';
import useApi from '@ac/hooks/use-api';
import useErrorHandler from '@ac/hooks/use-error-handler';
import useIdentifierParam from '@ac/hooks/use-identifier-param';
import useStepUp, { useStepUpEntry } from '@ac/hooks/use-step-up';
import SecondaryPageLayout from '@ac/layouts/SecondaryPageLayout';

import styles from '../CodeFlow/index.module.scss';

type FormFields = {
  username: string;
};

const Username = () => {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const { loading } = useContext(LoadingContext);
  const { accountCenterSettings, experienceSettings, refreshUserInfo, setToast, userInfo } =
    useContext(PageContext);
  const { requestStepUp } = useStepUp();
  const identifierParam = useIdentifierParam();
  const defaultUsername = identifierParam ?? userInfo?.username ?? '';
  const updateUsernameRequest = useApi(updateUsername);
  const handleError = useErrorHandler();

  const {
    control,
    handleSubmit,
    formState: { errors },
  } = useForm<FormFields>({
    reValidateMode: 'onSubmit',
    values: { username: defaultUsername },
    resetOptions: { keepDirtyValues: true },
  });

  /**
   * Replaces the static page description (which states the default hard-floor rules) when the
   * tenant policy is restrictive, so the page never contradicts the enforced policy.
   */
  const usernamePolicyDescription = useMemo(
    () => buildUsernamePolicyDescription(experienceSettings?.usernamePolicy, t),
    [experienceSettings?.usernamePolicy, t]
  );

  const isEnabled =
    Boolean(accountCenterSettings?.enabled) &&
    accountCenterSettings?.fields.username === AccountCenterControlValue.Edit;
  const { isReady, hasFailed } = useStepUpEntry({ enabled: isEnabled });

  if (!isEnabled) {
    return (
      <ErrorPage titleKey="error.something_went_wrong" messageKey="error.feature_not_enabled" />
    );
  }

  if (!isReady) {
    return <StepUpEntryFallback hasFailed={hasFailed} />;
  }

  const onSubmit = handleSubmit(async ({ username: rawUsername }) => {
    const username = rawUsername.trim();
    const [error] = await updateUsernameRequest({ username });

    if (error) {
      if (await requestStepUp(error, { type: 'enter-subpage' })) {
        return;
      }

      await handleError(error, {
        'user.username_already_in_use': async () => {
          setToast(t('error.username_exists'));
        },
        'user.username_required': async () => {
          setToast(t('error.username_required'));
        },
        'user.username_invalid_charset': async () => {
          setToast(t('error.username_invalid_charset'));
        },
        'user.username_should_not_start_with_number': async () => {
          setToast(t('error.username_should_not_start_with_number'));
        },
      });
      return;
    }

    await refreshUserInfo();
    void navigate(usernameSuccessRoute, { replace: true });
  });

  return (
    <SecondaryPageLayout
      title="account_center.username.title"
      description={
        usernamePolicyDescription
          ? 'account_center.username.policy_description'
          : 'account_center.username.description'
      }
      descriptionProps={{ requirements: usernamePolicyDescription }}
    >
      <form className={styles.container} onSubmit={onSubmit}>
        <Controller
          control={control}
          name="username"
          rules={{
            validate: (rawValue) => {
              const trimmed = rawValue.trim();

              if (!trimmed) {
                return t('error.username_required');
              }

              const validationError = validateUsername(trimmed, experienceSettings?.usernamePolicy);

              if (!validationError) {
                return true;
              }

              return typeof validationError === 'string'
                ? t(`error.${validationError}`)
                : t(`error.${validationError.code}`, validationError.data ?? {});
            },
          }}
          render={({ field }) => (
            <InputField
              {...field}
              // eslint-disable-next-line jsx-a11y/no-autofocus -- Focus username input on page entry.
              autoFocus
              autoComplete="username"
              className={styles.identifierInput}
              label={t('input.username')}
              errorMessage={errors.username?.message}
              isDanger={Boolean(errors.username)}
              isSuffixFocusVisible={Boolean(field.value)}
              suffix={
                <IconButton
                  aria-label={t('action.clear')}
                  onMouseDown={(event) => {
                    event.preventDefault();
                  }}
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
        <Button
          className={styles.submit}
          title="action.save"
          htmlType="submit"
          isLoading={loading}
        />
      </form>
    </SecondaryPageLayout>
  );
};

export default Username;
