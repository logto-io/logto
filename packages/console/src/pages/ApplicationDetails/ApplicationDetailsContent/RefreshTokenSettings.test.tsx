import { type ApplicationResponse, ApplicationType, defaultGrantTtlInDays } from '@logto/schemas';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import type * as React from 'react';
import { FormProvider, useForm } from 'react-hook-form';

import RefreshTokenSettings, {
  getGrantTtlNoticeKey,
  parseOptionalGrantTtlInput,
} from './RefreshTokenSettings';
import { applicationFormDataParser, type ApplicationForm } from './utils';

const mockIsDevFeaturesEnabled = jest.fn(() => true);

jest.mock('@/consts/env', () => ({
  get isDevFeaturesEnabled() {
    return mockIsDevFeaturesEnabled();
  },
}));

jest.mock('@/components/FormCard', () => ({
  __esModule: true,
  default: ({ children }: { readonly children: React.ReactNode }) => <section>{children}</section>,
}));

jest.mock('@/ds-components/FormField', () => ({
  __esModule: true,
  default: ({
    children,
    title,
  }: {
    readonly children: React.ReactNode;
    readonly title: string;
  }) => (
    <div>
      <span>{title}</span>
      {children}
    </div>
  ),
}));

jest.mock('@/ds-components/InlineNotification', () => ({
  __esModule: true,
  default: ({ children }: { readonly children: React.ReactNode }) => (
    <div role="note">{children}</div>
  ),
}));

jest.mock('@/ds-components/TextLink', () => ({
  __esModule: true,
  default: ({ children, href }: { readonly children: React.ReactNode; readonly href?: string }) => (
    <a href={href}>{children}</a>
  ),
}));

jest.mock('@/ds-components/TextInput', () => {
  const ReactModule = jest.requireActual<typeof React>('react');

  return {
    __esModule: true,
    default: ReactModule.forwardRef<
      HTMLInputElement,
      React.InputHTMLAttributes<HTMLInputElement> & { readonly error?: string }
    >(({ error, ...rest }, ref) => (
      <div>
        <input ref={ref} {...rest} />
        {error && <span role="alert">{error}</span>}
      </div>
    )),
  };
});

jest.mock('@/ds-components/Switch', () => {
  const ReactModule = jest.requireActual<typeof React>('react');

  return {
    __esModule: true,
    default: ReactModule.forwardRef<
      HTMLInputElement,
      React.InputHTMLAttributes<HTMLInputElement> & { readonly label?: React.ReactNode }
    >(({ label, ...rest }, ref) => (
      <label>
        <input ref={ref} type="checkbox" {...rest} />
        <span>{label}</span>
      </label>
    )),
  };
});

const createApplication = (
  type: ApplicationType = ApplicationType.SPA,
  customClientMetadata: ApplicationResponse['customClientMetadata'] = {}
): ApplicationResponse => ({
  tenantId: 'default',
  id: 'app-id',
  name: 'Test app',
  secret: 'secret',
  description: null,
  type,
  oidcClientMetadata: { redirectUris: [], postLogoutRedirectUris: [] },
  customClientMetadata,
  protectedAppMetadata: null,
  customData: {},
  isThirdParty: false,
  appLevelAccessControlEnabled: false,
  createdAt: 0,
  isAdmin: false,
});

type TestFormProps = {
  readonly data: ApplicationResponse;
  readonly onSubmit: (
    payload: ReturnType<typeof applicationFormDataParser.toRequestPayload>
  ) => void;
};

function TestForm({ data, onSubmit }: TestFormProps) {
  const formMethods = useForm<ApplicationForm>({
    defaultValues: applicationFormDataParser.fromResponse(data),
    mode: 'onBlur',
  });

  return (
    <FormProvider {...formMethods}>
      <form
        onSubmit={formMethods.handleSubmit((formData) => {
          onSubmit(applicationFormDataParser.toRequestPayload(formData));
        })}
      >
        <RefreshTokenSettings data={data} />
        <button type="submit">Save</button>
      </form>
    </FormProvider>
  );
}

describe('parseOptionalGrantTtlInput()', () => {
  it('maps empty and nullish inputs to undefined', () => {
    expect(parseOptionalGrantTtlInput(undefined)).toBeUndefined();
    expect(parseOptionalGrantTtlInput(null)).toBeUndefined();
    expect(parseOptionalGrantTtlInput('')).toBeUndefined();
    expect(parseOptionalGrantTtlInput('   ')).toBeUndefined();
  });

  it('parses numeric strings and preserves numeric inputs', () => {
    expect(parseOptionalGrantTtlInput('30')).toBe(30);
    expect(parseOptionalGrantTtlInput(' 180 ')).toBe(180);
    expect(parseOptionalGrantTtlInput(0)).toBe(0);
    expect(parseOptionalGrantTtlInput('3.5')).toBe(3.5);
    expect(parseOptionalGrantTtlInput('abc')).toBeNaN();
  });
});

describe('getGrantTtlNoticeKey()', () => {
  it('returns undefined when grantTtlInDays is unset or invalid', () => {
    expect(
      getGrantTtlNoticeKey({
        applicationType: ApplicationType.SPA,
        grantTtlInDays: undefined,
        refreshTokenTtlInDays: 14,
        rotateRefreshToken: true,
      })
    ).toBeUndefined();

    for (const invalid of [0, -1, 366, 3.5, Number.NaN]) {
      expect(
        getGrantTtlNoticeKey({
          applicationType: ApplicationType.SPA,
          grantTtlInDays: invalid,
          refreshTokenTtlInDays: 14,
          rotateRefreshToken: true,
        })
      ).toBeUndefined();
    }
  });

  it('returns the SPA notice when grantTtlInDays exceeds refreshTokenTtlInDays on SPA', () => {
    expect(
      getGrantTtlNoticeKey({
        applicationType: ApplicationType.SPA,
        grantTtlInDays: 30,
        refreshTokenTtlInDays: 14,
        rotateRefreshToken: true,
      })
    ).toBe('application_details.grant_ttl_greater_than_refresh_token_ttl_spa');
  });

  it('returns the rotation-disabled notice when rotation is off and grantTtlInDays is greater', () => {
    for (const applicationType of [
      ApplicationType.Traditional,
      ApplicationType.Native,
      ApplicationType.SPA,
    ]) {
      expect(
        getGrantTtlNoticeKey({
          applicationType,
          grantTtlInDays: 30,
          refreshTokenTtlInDays: 14,
          rotateRefreshToken: false,
        })
      ).toBe('application_details.grant_ttl_greater_than_refresh_token_ttl_no_rotation');
    }
  });

  it('returns undefined for rotating Traditional/Native apps when grantTtlInDays is greater', () => {
    for (const applicationType of [ApplicationType.Traditional, ApplicationType.Native]) {
      expect(
        getGrantTtlNoticeKey({
          applicationType,
          grantTtlInDays: 30,
          refreshTokenTtlInDays: 14,
          rotateRefreshToken: true,
        })
      ).toBeUndefined();
    }
  });

  it('returns the capped notice when grantTtlInDays is less than refreshTokenTtlInDays', () => {
    expect(
      getGrantTtlNoticeKey({
        applicationType: ApplicationType.Traditional,
        grantTtlInDays: 7,
        refreshTokenTtlInDays: 14,
        rotateRefreshToken: true,
      })
    ).toBe('application_details.grant_ttl_less_than_refresh_token_ttl');
  });

  it('returns undefined when grantTtlInDays equals refreshTokenTtlInDays', () => {
    expect(
      getGrantTtlNoticeKey({
        applicationType: ApplicationType.SPA,
        grantTtlInDays: 14,
        refreshTokenTtlInDays: 14,
        rotateRefreshToken: true,
      })
    ).toBeUndefined();
  });
});

describe('RefreshTokenSettings Grant TTL field', () => {
  beforeEach(() => {
    mockIsDevFeaturesEnabled.mockReturnValue(true);
  });

  it('hides Grant TTL and omits grantTtlInDays on save when dev features are off', async () => {
    mockIsDevFeaturesEnabled.mockReturnValue(false);
    const onSubmit = jest.fn();

    render(
      <TestForm
        data={createApplication(ApplicationType.SPA, {
          grantTtlInDays: 7,
          refreshTokenTtlInDays: 30,
        })}
        onSubmit={onSubmit}
      />
    );

    expect(screen.queryByPlaceholderText(String(defaultGrantTtlInDays))).toBeNull();

    fireEvent.click(screen.getByRole('button', { name: 'Save' }));

    await waitFor(() => {
      expect(onSubmit).toHaveBeenCalledTimes(1);
    });

    const submitted = JSON.parse(JSON.stringify(onSubmit.mock.calls[0]?.[0])) as {
      customClientMetadata?: Record<string, unknown>;
    };
    expect(submitted.customClientMetadata).not.toHaveProperty('grantTtlInDays');
    expect(submitted.customClientMetadata?.refreshTokenTtlInDays).toBe(30);
  });

  it.each([false, true])(
    'shows the shorter grant notice for Native (device flow %s)',
    (isDeviceFlow) => {
      render(
        <TestForm
          data={createApplication(ApplicationType.Native, { isDeviceFlow, grantTtlInDays: 7 })}
          onSubmit={jest.fn()}
        />
      );

      expect(
        screen.getByPlaceholderText<HTMLInputElement>(String(defaultGrantTtlInDays)).value
      ).toBe('7');
      expect(screen.getByRole('note').textContent).toBe(
        'admin_console.application_details.grant_ttl_less_than_refresh_token_ttl'
      );
    }
  );

  it('shows no notice on an untouched SPA and accepts setting, updating, and clearing', async () => {
    const onSubmit = jest.fn();

    render(
      <TestForm
        data={createApplication(ApplicationType.SPA, { grantTtlInDays: 30 })}
        onSubmit={onSubmit}
      />
    );

    const grantTtlInput = screen.getByPlaceholderText<HTMLInputElement>(
      String(defaultGrantTtlInDays)
    );
    expect(grantTtlInput.value).toBe('30');
    expect(screen.getByRole('note').textContent).toBe(
      'admin_console.application_details.grant_ttl_greater_than_refresh_token_ttl_spa'
    );

    fireEvent.change(grantTtlInput, { target: { value: '' } });

    await waitFor(() => {
      expect(screen.queryByRole('note')).toBeNull();
    });

    fireEvent.click(screen.getByRole('button', { name: 'Save' }));

    await waitFor(() => {
      expect(onSubmit).toHaveBeenCalledTimes(1);
    });

    const cleared = JSON.parse(JSON.stringify(onSubmit.mock.calls[0]?.[0])) as {
      customClientMetadata?: Record<string, unknown>;
    };
    expect(cleared.customClientMetadata).not.toHaveProperty('grantTtlInDays');

    fireEvent.change(grantTtlInput, { target: { value: '7' } });

    await waitFor(() => {
      expect(screen.getByRole('note').textContent).toBe(
        'admin_console.application_details.grant_ttl_less_than_refresh_token_ttl'
      );
    });

    fireEvent.click(screen.getByRole('button', { name: 'Save' }));

    await waitFor(() => {
      expect(onSubmit).toHaveBeenCalledTimes(2);
    });

    const updated = JSON.parse(JSON.stringify(onSubmit.mock.calls[1]?.[0])) as {
      customClientMetadata?: Record<string, unknown>;
    };
    expect(updated.customClientMetadata?.grantTtlInDays).toBe(7);
  });

  it('shows no notice on an untouched SPA when grantTtlInDays is omitted', () => {
    render(<TestForm data={createApplication(ApplicationType.SPA)} onSubmit={jest.fn()} />);

    expect(screen.getByPlaceholderText(String(defaultGrantTtlInDays))).toBeTruthy();
    expect(screen.queryByRole('note')).toBeNull();
  });

  it('shows the rotation-disabled notice when toggling rotation off on a Traditional app', async () => {
    render(
      <TestForm
        data={createApplication(ApplicationType.Traditional, { grantTtlInDays: 30 })}
        onSubmit={jest.fn()}
      />
    );

    expect(screen.queryByRole('note')).toBeNull();

    const switches = screen.getAllByRole<HTMLInputElement>('checkbox');
    const rotateSwitch = switches[1];
    expect(rotateSwitch?.checked).toBe(true);

    if (rotateSwitch) {
      fireEvent.click(rotateSwitch);
    }

    await waitFor(() => {
      expect(screen.getByRole('note').textContent).toBe(
        'admin_console.application_details.grant_ttl_greater_than_refresh_token_ttl_no_rotation'
      );
    });
  });

  it.each([
    ['0', 'admin_console.errors.number_should_be_between_inclusive'],
    ['-1', 'admin_console.errors.number_should_be_between_inclusive'],
    ['366', 'admin_console.errors.number_should_be_between_inclusive'],
    ['3.5', 'admin_console.errors.should_be_an_integer'],
    ['abc', 'admin_console.errors.should_be_an_integer'],
  ])('rejects invalid Grant TTL %p without showing a contextual notice', async (value, error) => {
    const onSubmit = jest.fn();
    render(<TestForm data={createApplication(ApplicationType.Traditional)} onSubmit={onSubmit} />);

    const grantTtlInput = screen.getByPlaceholderText(String(defaultGrantTtlInDays));
    fireEvent.change(grantTtlInput, { target: { value } });
    fireEvent.click(screen.getByRole('button', { name: 'Save' }));

    await waitFor(() => {
      expect(screen.getByRole('alert').textContent).toBe(error);
    });
    expect(screen.queryByRole('note')).toBeNull();
    expect(onSubmit).not.toHaveBeenCalled();
  });
});
