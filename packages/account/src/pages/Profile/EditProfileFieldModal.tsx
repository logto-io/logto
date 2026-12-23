import SelectField from '@experience/components/InputFields/SelectField';
import CloseIcon from '@experience/shared/assets/icons/nav-close.svg?react';
import Button from '@experience/shared/components/Button';
import InputField from '@experience/shared/components/InputFields/InputField';
import { CustomProfileFieldType, type JsonObject, type UserProfileResponse } from '@logto/schemas';
import type { Nullable } from '@silverhand/essentials';
import { useMemo } from 'react';
import { Controller, useForm } from 'react-hook-form';
import { useTranslation } from 'react-i18next';
import ReactModal from 'react-modal';

import { updateCustomData, updateName, updateProfile } from '@ac/apis/account';
import useApi from '@ac/hooks/use-api';
import useErrorHandler from '@ac/hooks/use-error-handler';

import DateField from './EditProfileFieldModal/DateField';
import {
  buildAddressProfileValue,
  buildEditableFields,
  getCustomDataValue,
  getDateFormat,
  getProfileValue,
  type EditableField,
  type EditableValue,
} from './EditProfileFieldModal/utils';
import { getValidationError } from './EditProfileFieldModal/validation';
import styles from './EditProfileFieldModal.module.scss';
import { getSelectOptionLabel } from './select-options';
import type { ProfileFieldRow } from './types';

type Props = {
  readonly field?: ProfileFieldRow;
  readonly userInfo?: Partial<UserProfileResponse>;
  readonly onClose: () => void;
  readonly onUpdated: () => Promise<void>;
};

type FormProps = Omit<Props, 'field'> & {
  readonly field: ProfileFieldRow;
};

type FormFields = {
  fields: Array<{ value: EditableValue }>;
};

const getSelectOptions = (
  { config, required }: EditableField,
  emptyOptionLabel: string,
  translate: (key: string) => string
) => [
  ...(required ? [] : [{ value: '', label: emptyOptionLabel }]),
  ...(config?.options?.map(({ label, value }) => ({
    value,
    label: getSelectOptionLabel(value, label, translate),
  })) ?? []),
];

type SubmitFieldUpdateParams = {
  readonly field: ProfileFieldRow;
  readonly fields: readonly EditableField[];
  readonly userInfo?: Partial<UserProfileResponse>;
  readonly values: Readonly<Record<string, EditableValue>>;
  readonly updateNameRequest: (payload: {
    name: Nullable<string>;
  }) => Promise<readonly [Nullable<unknown>, void?]>;
  readonly updateCustomDataRequest: (
    payload: JsonObject
  ) => Promise<readonly [Nullable<unknown>, void?]>;
  readonly updateProfileRequest: (
    payload: Parameters<typeof updateProfile>[1]
  ) => Promise<readonly [Nullable<unknown>, void?]>;
};

const submitFieldUpdate = async ({
  field,
  fields,
  userInfo,
  values,
  updateNameRequest,
  updateCustomDataRequest,
  updateProfileRequest,
}: SubmitFieldUpdateParams) => {
  if (field.controlKey === 'name') {
    return updateNameRequest({ name: getProfileValue(values.name ?? '').trim() || null });
  }

  if (field.controlKey === 'customData') {
    const [customField] = fields;

    if (!customField) {
      throw new TypeError('Expected a custom data field to edit');
    }

    return updateCustomDataRequest({
      ...userInfo?.customData,
      [field.name]: getCustomDataValue(customField, values[field.name] ?? ''),
    } satisfies JsonObject);
  }

  return updateProfileRequest({
    ...userInfo?.profile,
    ...(field.name === 'address' || field.field?.type === CustomProfileFieldType.Address
      ? {
          address: buildAddressProfileValue(userInfo?.profile?.address, fields, values),
        }
      : Object.fromEntries(fields.map(({ name }) => [name, getProfileValue(values[name] ?? '')]))),
  });
};

const EditProfileFieldForm = ({ field, userInfo, onClose, onUpdated }: FormProps) => {
  const { t } = useTranslation();
  const updateNameRequest = useApi(updateName);
  const updateProfileRequest = useApi(updateProfile);
  const updateCustomDataRequest = useApi(updateCustomData);
  const handleError = useErrorHandler();

  const fields = useMemo(() => buildEditableFields(field, userInfo, t), [field, t, userInfo]);
  const defaultValues = useMemo<FormFields>(
    () => ({
      fields: buildEditableFields(field, userInfo, t).map(({ value }) => ({ value })),
    }),
    // eslint-disable-next-line react-hooks/exhaustive-deps -- Capture initial form values once per mounted `field.name`; ignore background `userInfo` refreshes.
    []
  );

  const {
    control,
    handleSubmit,
    formState: { isSubmitting },
  } = useForm<FormFields>({
    reValidateMode: 'onSubmit',
    defaultValues,
  });

  const onSubmit = handleSubmit(async (formData) => {
    const values = Object.fromEntries(
      fields.map((editableField, index) => [
        editableField.name,
        formData.fields[index]?.value ?? editableField.value,
      ])
    );

    try {
      const [error] = await submitFieldUpdate({
        field,
        fields,
        userInfo,
        values,
        updateNameRequest,
        updateCustomDataRequest,
        updateProfileRequest,
      });

      if (error) {
        await handleError(error);
        return;
      }

      await onUpdated();
      onClose();
    } catch (error: unknown) {
      await handleError(error);
    }
  });

  return (
    <>
      <div className={styles.header}>
        <div className={styles.title}>{t('action.change', { method: field.label })}</div>
        <button
          type="button"
          className={styles.closeButton}
          aria-label={t('action.close')}
          onClick={onClose}
        >
          <CloseIcon />
        </button>
      </div>
      <form onSubmit={onSubmit}>
        <div className={styles.content}>
          {fields.map((editableField, index) => (
            <Controller
              key={editableField.name}
              control={control}
              name={`fields.${index}.value`}
              rules={{
                validate: (value) => getValidationError(value, editableField, t) ?? true,
              }}
              render={({ field: formField, fieldState: { error } }) => {
                const { value } = formField;

                if (editableField.type === CustomProfileFieldType.Checkbox) {
                  return (
                    <label className={styles.checkboxField}>
                      <input
                        ref={formField.ref}
                        type="checkbox"
                        name={editableField.name}
                        checked={Boolean(value)}
                        onBlur={formField.onBlur}
                        onChange={({ currentTarget }) => {
                          formField.onChange(currentTarget.checked);
                        }}
                      />
                      <span>{editableField.label}</span>
                    </label>
                  );
                }

                if (editableField.type === CustomProfileFieldType.Select) {
                  return (
                    <SelectField
                      name={editableField.name}
                      label={editableField.label}
                      value={getProfileValue(value)}
                      options={getSelectOptions(
                        editableField,
                        t('account_center.security.not_set'),
                        t
                      )}
                      description={editableField.description}
                      errorMessage={error?.message}
                      required={editableField.required}
                      placeholder={editableField.config?.placeholder}
                      onBlur={formField.onBlur}
                      onChange={formField.onChange}
                    />
                  );
                }

                if (editableField.type === CustomProfileFieldType.Date) {
                  return (
                    <DateField
                      name={editableField.name}
                      label={editableField.label}
                      dateFormat={getDateFormat(editableField.config)}
                      value={value}
                      description={editableField.description}
                      errorMessage={error?.message}
                      isRequired={editableField.required}
                      placeholder={editableField.config?.placeholder}
                      onChange={formField.onChange}
                    />
                  );
                }

                return (
                  <InputField
                    {...formField}
                    // eslint-disable-next-line jsx-a11y/no-autofocus -- Focus first field when opening the edit modal.
                    autoFocus={index === 0}
                    name={editableField.name}
                    label={editableField.label}
                    type={
                      editableField.type === CustomProfileFieldType.Number
                        ? 'number'
                        : editableField.type === CustomProfileFieldType.Url
                          ? 'url'
                          : 'text'
                    }
                    required={editableField.required}
                    value={getProfileValue(value)}
                    description={editableField.description}
                    errorMessage={error?.message}
                    isDanger={Boolean(error)}
                    placeholder={editableField.config?.placeholder}
                  />
                );
              }}
            />
          ))}
        </div>
        <div className={styles.footer}>
          <Button title="action.cancel" type="secondary" onClick={onClose} />
          <Button title="action.save" type="primary" htmlType="submit" isLoading={isSubmitting} />
        </div>
      </form>
    </>
  );
};

const EditProfileFieldModal = ({ field, userInfo, onClose, onUpdated }: Props) => (
  <ReactModal
    shouldCloseOnEsc
    shouldCloseOnOverlayClick
    isOpen={Boolean(field)}
    className={styles.modal}
    overlayClassName={styles.overlay}
    onRequestClose={onClose}
  >
    {field && (
      <EditProfileFieldForm
        key={field.name}
        field={field}
        userInfo={userInfo}
        onClose={onClose}
        onUpdated={onUpdated}
      />
    )}
  </ReactModal>
);

export default EditProfileFieldModal;
