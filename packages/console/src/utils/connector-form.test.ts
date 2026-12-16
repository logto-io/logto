import { createMockConnectorFactory, emailSyncSwitch } from '@/test-utils/connector';

import { convertFactoryResponseToForm, parseFormConfig } from './connector-form';

it.each([
  { defaultValue: true, json: '{"disableEmailSync":true}' },
  { defaultValue: false, json: '{"disableEmailSync":false}' },
  { defaultValue: undefined, json: '{}' },
])('serializes the installed switch default of $defaultValue', ({ defaultValue, json }) => {
  const formItems = [{ ...emailSyncSwitch, defaultValue }];
  const { formConfig } = convertFactoryResponseToForm(createMockConnectorFactory({ formItems }));

  expect(JSON.stringify(parseFormConfig(formConfig, formItems))).toBe(json);
});
