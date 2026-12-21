import { emailRegEx, usernameRegEx } from '@logto/core-kit';
import type { SignInExperience, User } from '@logto/schemas';
import { parsePhoneNumber } from '@logto/shared/universal';
import { conditionalString, trySafe } from '@silverhand/essentials';
import { parsePhoneNumberWithError } from 'libphonenumber-js/mobile';
import { useForm, useController } from 'react-hook-form';
import { toast } from 'react-hot-toast';
import { Trans, useTranslation } from 'react-i18next';
import { useOutletContext } from 'react-router-dom';
import useSWRImmutable from 'swr/immutable';

import DetailsForm from '@/components/DetailsForm';
import FormCard from '@/components/FormCard';
import LearnMore from '@/components/LearnMore';
import UnsavedChangesAlertModal from '@/components/UnsavedChangesAlertModal';
import { profilePropertyReferenceLink, userCustomData } from '@/consts';
import CodeEditor from '@/ds-components/CodeEditor';
import FormField from '@/ds-components/FormField';
import Skeleton from '@/ds-components/FormField/Skeleton';
import TextInput from '@/ds-components/TextInput';
import TextLink from '@/ds-components/TextLink';
import ImageUploaderField from '@/ds-components/Uploader/ImageUploaderField';
import useApi, { type RequestError } from '@/hooks/use-api';
import { useConfirmModal } from '@/hooks/use-confirm-modal';
import useDocumentationUrl from '@/hooks/use-documentation-url';
import useUserAssetsService from '@/hooks/use-user-assets-service';
import { trySubmitSafe } from '@/utils/form';
import { safeParseJsonObject } from '@/utils/json';
import { getUserTitle } from '@/utils/user';
import { uriValidator } from '@/utils/validator';

import { type UserDetailsForm, type UserDetailsOutletContext } from '../types';
import { userDetailsParser } from '../utils';

import PersonalAccessTokens from './PersonalAccessTokens';
import UserConnections from './UserConnections';
import UserMfaVerifications from './UserMfaVerifications';
import UserPassword from './UserPassword';
import UserSessions from './UserSessions';
import UserSignInPasskeys from './UserSignInPasskeys';
import UserThirdPartyApps from './UserThirdPartyApps';
import UserTrustedDevices from './UserTrustedDevices';

function UserSettings() {
  const { t } = useTranslation(undefined, { keyPrefix: 'admin_console' });
  const { getDocumentationUrl } = useDocumentationUrl();
  const { show } = useConfirmModal();
  const { user, isDeleting, onUserUpdated } = useOutletContext<UserDetailsOutletContext>();
  const { isReady: isUserAssetsServiceReady, isLoading: isUserAssetsServiceLoading } =
    useUserAssetsService();

  const userFormData = userDetailsParser.toLocalForm(user);

  const { data: signInExperience } = useSWRImmutable<SignInExperience, RequestError>(
    'api/sign-in-exp'
  );

  const {
    handleSubmit,
    register,
    control,
    reset,
    formState: { isSubmitting, errors, isDirty },
  } = useForm<UserDetailsForm>({ defaultValues: userFormData });

  const { field: avatar } = useController({
    name: 'avatar',
    control,
    rules: {
      validate: (value) => !value || uriValidator(value) || t('errors.invalid_uri_format'),
    },
  });
  const { field: customData } = useController({ name: 'customData', control });
  const { field: profile } = useController({ name: 'profile', control });

  const api = useApi();

  const onSubmit = handleSubmit(
    trySubmitSafe(async (formData) => {
      if (isSubmitting) {
        return;
      }
      const { identities, id: userId } = user;
      const { customData, profile, username, primaryEmail, primaryPhone } = formData;

      if (!username && !primaryEmail && !primaryPhone && Object.keys(identities).length === 0) {
        const [result] = await show({
          ModalContent: t('user_details.warning_no_sign_in_identifier'),
          type: 'confirm',
        });

        if (!result) {
          return;
        }
      }

      const parsedCustomData = safeParseJsonObject(customData);
      if (!parsedCustomData.success) {
        toast.error(t('user_details.custom_data_invalid'));
        return;
      }

      const parsedProfile = safeParseJsonObject(profile);
      if (!parsedProfile.success) {
        toast.error(t('user_details.profile_invalid'));
        return;
      }

      const payload: Partial<User> = {
        ...formData,
        primaryPhone: conditionalString(primaryPhone && parsePhoneNumber(primaryPhone)),
        customData: parsedCustomData.data,
        profile: parsedProfile.data,
      };

      const updatedUser = await api.patch(`api/users/${userId}`, { json: payload }).json<User>();
      reset(userDetailsParser.toLocalForm(updatedUser));
      onUserUpdated(updatedUser);
      toast.success(t('general.saved'));
    })
  );

  return (
    <>
      <DetailsForm
        isSubmitting={isSubmitting}
        isDirty={isDirty}
        onSubmit={onSubmit}
        onDiscard={reset}
      >
        <FormCard
          title="user_details.authentication"
          description="user_details.authentication_description"
          learnMoreLink={{
            href: getDocumentationUrl('/docs/references/users'),
            targetBlank: 'noopener',
          }}
        >
          <FormField title="user_details.field_email">
            <TextInput
              {...register('primaryEmail', {
                pattern: { value: emailRegEx, message: t('errors.email_pattern_error') },
              })}
              error={errors.primaryEmail?.message}
              placeholder={t('users.placeholder_email')}
            />
          </FormField>
          <FormField title="user_details.field_phone">
            <TextInput
              {...register('primaryPhone', {
                validate: (value) => {
                  if (!value) {
                    return true;
                  }
                  const parsed = trySafe(() => parsePhoneNumberWithError(value));

                  return (
                    // eslint-disable-next-line @typescript-eslint/prefer-nullish-coalescing
                    parsed?.isValid() || t('errors.phone_pattern_error')
                  );
                },
              })}
              error={errors.primaryPhone?.message}
              placeholder={t('users.placeholder_phone')}
            />
          </FormField>
          <FormField title="user_details.field_username">
            <TextInput
              {...register('username', {
                pattern: { value: usernameRegEx, message: t('errors.username_pattern_error') },
              })}
              error={errors.username?.message}
              placeholder={t('users.placeholder_username')}
            />
          </FormField>
          <FormField title="user_details.field_password">
            <UserPassword
              user={user}
              onResetPassword={() => {
                onUserUpdated({ ...user, hasPassword: true });
              }}
            />
          </FormField>
          {signInExperience?.passkeySignIn.enabled && (
            <FormField title="user_details.passkey.field_name">
              <UserSignInPasskeys userId={user.id} />
            </FormField>
          )}
          <FormField title="user_details.mfa.field_name">
            <UserMfaVerifications userId={user.id} />
          </FormField>
          <PersonalAccessTokens userId={user.id} />
        </FormCard>
        <UserConnections userId={user.id} />
        <UserSessions userId={user.id} />
        <UserTrustedDevices key={user.id} userId={user.id} />
        <UserThirdPartyApps userId={user.id} userName={getUserTitle(user)} />
        <FormCard title="user_details.user_profile">
          <FormField title="user_details.field_name">
            <TextInput {...register('name')} placeholder={t('users.placeholder_name')} />
          </FormField>
          {isUserAssetsServiceLoading ? (
            <Skeleton formFieldCount={1} />
          ) : (
            <FormField
              title={
                isUserAssetsServiceReady ? 'profile.fields.avatar' : 'user_details.field_avatar'
              }
            >
              {isUserAssetsServiceReady ? (
                <ImageUploaderField
                  name={t('profile.fields.avatar')}
                  value={avatar.value}
                  onChange={avatar.onChange}
                />
              ) : (
                <TextInput
                  {...avatar}
                  error={errors.avatar?.message}
                  placeholder={t('user_details.field_avatar_placeholder')}
                />
              )}
            </FormField>
          )}
          <FormField
            title="user_details.field_custom_data"
            tip={
              <>
                {t('user_details.field_custom_data_tip')}
                <LearnMore href={userCustomData} />
              </>
            }
          >
            <CodeEditor language="json" value={customData.value} onChange={customData.onChange} />
          </FormField>
          <FormField
            title="user_details.field_profile"
            tip={
              <Trans
                components={{
                  a: (
                    <TextLink
                      href={getDocumentationUrl(profilePropertyReferenceLink)}
                      targetBlank="noopener"
                    />
                  ),
                }}
              >
                {t('user_details.field_profile_tip')}
              </Trans>
            }
          >
            <CodeEditor language="json" value={profile.value} onChange={profile.onChange} />
          </FormField>
        </FormCard>
      </DetailsForm>
      <UnsavedChangesAlertModal hasUnsavedChanges={!isDeleting && isDirty} />
    </>
  );
}

export default UserSettings;
