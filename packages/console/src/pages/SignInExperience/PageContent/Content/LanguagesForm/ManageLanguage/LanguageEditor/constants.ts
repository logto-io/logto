import {
  type LocalePhraseGroupKey,
  type LocalePhraseKey,
} from '@logto/phrases-experience/lib/types';

import { isDevFeaturesEnabled } from '@/consts/env';

/**
 * List of locale phrase groups that should be hidden from the experience UI language editor.
 *
 * Note:
 * - Not allowed customized phrases groups should be added here. Currently only the `development_tenant` group is not allowed.
 *
 * - Unreleased feature phrase group keys should be added here and controlled by the `isDevFeaturesEnabled` flag.
 * @example
 * ```ts
 * export const hiddenLocalePhraseGroups: readonly LocalePhraseGroupKey[] = [
 *  'development_tenant',
 *  ...conditionalArray(!isDevFeaturesEnabled && 'mfa'),
 * ];
 * ```
 */
export const hiddenLocalePhraseGroups: readonly LocalePhraseGroupKey[] = ['development_tenant'];

/**
 * List of locale phrase key that should be hidden from the experience UI language editor.
 *
 * Note:
 * Unreleased feature phrase keys should be added here and controlled by the `isDevFeaturesEnabled` flag.
 * @example
 * ```ts
 * export const hiddenLocalePhrases: readonly LocalePhraseKey[] = [
 * ...conditionalArray(
 *    !isDevFeaturesEnabled &&
 *      ([
 *        'action.copy',
 *        'action.verify_via_passkey',
 *        'action.download',
 *        'input.backup_code',
 *      ] satisfies LocalePhraseKey[])
 *  ),
 * ];
 * ```
 */
export const hiddenLocalePhrases: readonly LocalePhraseKey[] = [
  // Deprecated phrase kept in built-in locales for existing custom phrases compatibility.
  'description.use',
  // Last sign-in method
  ...(isDevFeaturesEnabled
    ? []
    : ([
        'description.last_sign_in_method',
        'description.last_used',
        'action.forget_sign_in_method',
      ] as const)),
];
