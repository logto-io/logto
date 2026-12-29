import { SignInIdentifier } from '@logto/schemas';
import { useState, useCallback, useMemo } from 'react';
import type { ChangeEventHandler } from 'react';

import { getDefaultCountryCallingCode, isAllowedCountryCallingCode } from '@/utils/country-code';
import { parseIdentifierValue, parsePhoneIdentifier } from '@/utils/form';

import { detectIdentifierType } from './utils';

export type IdentifierInputType =
  | SignInIdentifier.Email
  | SignInIdentifier.Phone
  | SignInIdentifier.Username;

export type IdentifierInputValue = {
  /**
   * The type of the identifier input.
   * `undefined` value is for the case when the user has inputted an identifier but the type is not yet determined in the `SmartInputField`.
   */
  type?: IdentifierInputType;
  /**
   * The value of the identifier input.
   */
  value: string;
};

type Props = {
  defaultValue?: string;
  enabledTypes: IdentifierInputType[];
  allowedCountryCallingCodes?: readonly string[];
};

const useSmartInputField = ({ defaultValue, enabledTypes, allowedCountryCallingCodes }: Props) => {
  const enabledTypeSet = useMemo(() => new Set(enabledTypes), [enabledTypes]);

  // Parse default type from enabled types and default value
  const defaultType = useMemo(
    () => detectIdentifierType({ value: defaultValue ?? '', enabledTypeSet }),
    [defaultValue, enabledTypeSet]
  );

  // Parse default value if provided
  const { countryCode: defaultCountryCode, inputValue: defaultInputValue } = useMemo(
    () => parseIdentifierValue(defaultType, defaultValue),
    [defaultType, defaultValue]
  );

  const [currentType, setCurrentType] = useState(defaultType);

  const initialValue = useMemo(() => {
    const allowedDefaultCountryCode = getDefaultCountryCallingCode(allowedCountryCallingCodes);
    // Do not prefill a number that cannot receive codes; fall back to the allowlist-aware default
    // and an empty input. Manually pasted international numbers still keep their own calling code
    // while displayed and are rejected by form validation.
    const shouldUseParsedDefault =
      !defaultCountryCode ||
      isAllowedCountryCallingCode(defaultCountryCode, allowedCountryCallingCodes);

    return {
      countryCode: shouldUseParsedDefault
        ? (defaultCountryCode ?? allowedDefaultCountryCode)
        : allowedDefaultCountryCode,
      inputValue: shouldUseParsedDefault ? (defaultInputValue ?? '') : '',
    };
  }, [allowedCountryCallingCodes, defaultCountryCode, defaultInputValue]);

  const [countryCode, setCountryCode] = useState<string>(initialValue.countryCode);

  const [inputValue, setInputValue] = useState<string>(initialValue.inputValue);

  const detectInputType = useCallback(
    (value: string) => detectIdentifierType({ value, enabledTypeSet, currentType }),
    [currentType, enabledTypeSet]
  );

  const onCountryCodeChange = useCallback(
    (value: string) => {
      if (currentType === SignInIdentifier.Phone) {
        const code = value.replace(/\D/g, '');
        setCountryCode(code);
      }
    },
    [currentType]
  );

  const resetCountryCodeIfDisallowed = useCallback(() => {
    if (!isAllowedCountryCallingCode(countryCode, allowedCountryCallingCodes)) {
      setCountryCode(getDefaultCountryCallingCode(allowedCountryCallingCodes));
    }
  }, [allowedCountryCallingCodes, countryCode]);

  const onInputValueChange = useCallback<ChangeEventHandler<HTMLInputElement>>(
    ({ target: { value } }) => {
      const trimValue = value.trim();

      if (!trimValue) {
        resetCountryCodeIfDisallowed();
      }

      if (enabledTypeSet.has(SignInIdentifier.Phone) && trimValue.startsWith('+')) {
        const phoneIdentifier = parsePhoneIdentifier(trimValue);

        if (phoneIdentifier) {
          setCountryCode(phoneIdentifier.countryCode);
          setInputValue(phoneIdentifier.inputValue);
          setCurrentType(SignInIdentifier.Phone);
          return;
        }

        /**
         * When phone is the only enabled type, the value is always treated as a phone number and
         * the country calling code is prepended to it. A leading `+` that does not yet parse into a
         * full number (e.g. `+7`) would otherwise produce a malformed value like `86+7`, so strip
         * it here since the `+` is already represented by the country code selector.
         */
        if (enabledTypeSet.size === 1) {
          setInputValue(trimValue.slice(1));
          setCurrentType(SignInIdentifier.Phone);
          return;
        }
      }

      setInputValue(trimValue);

      const type = detectInputType(trimValue);
      setCurrentType(type);
    },
    [detectInputType, enabledTypeSet, resetCountryCodeIfDisallowed]
  );

  const onInputValueClear = useCallback(() => {
    setInputValue('');
    setCurrentType(enabledTypeSet.size === 1 ? defaultType : undefined);
    resetCountryCodeIfDisallowed();
  }, [defaultType, enabledTypeSet.size, resetCountryCodeIfDisallowed]);

  return {
    countryCode,
    onCountryCodeChange,
    inputValue,
    onInputValueChange,
    onInputValueClear,
    identifierType: currentType,
  };
};

export default useSmartInputField;
