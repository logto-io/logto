import { UAParser } from 'ua-parser-js';

/** Raw metadata used to derive a device title and approximate location. */
export type DeviceDisplayMetadata = {
  readonly userAgent?: string;
  readonly country?: string;
  readonly city?: string;
};

type SignInContext = DeviceDisplayMetadata & {
  readonly ip?: string;
};

type SessionWithLastSubmission = {
  readonly lastSubmission?: {
    readonly signInContext?: unknown;
  } | null;
};

type ParsedUserAgentInfo = {
  readonly browserName?: string;
  readonly osName?: string;
  readonly deviceModel?: string;
};

/** Normalized device information shared by session and device-management views. */
export type DeviceDisplayInfo = ParsedUserAgentInfo & {
  readonly name?: string;
  readonly location?: string;
  readonly city?: string;
  readonly country?: string;
};

export type SessionDisplayInfo = DeviceDisplayInfo & {
  readonly ip?: string;
};

type NamedEntity = {
  readonly id: string;
  readonly name: string;
};

type UserApplicationGrant = {
  readonly id: string;
  readonly payload: {
    readonly clientId: string;
    readonly iat: number;
  };
  readonly application: NamedEntity;
};

type UserApplicationConsent = {
  readonly application: NamedEntity;
  readonly organizations: readonly NamedEntity[];
};

export type UserApplicationGrantGroup = {
  readonly id: string;
  readonly applicationId: string;
  readonly applicationName: string;
  readonly iat?: number;
  readonly grantIds: string[];
  readonly organizations: readonly NamedEntity[];
};

const signInContextKeys = ['ip', 'userAgent', 'country', 'city'] as const;

const hasOptionalStringProperty = (value: object, key: (typeof signInContextKeys)[number]) => {
  const property: unknown = Reflect.get(value, key);

  return property === undefined || typeof property === 'string';
};

const isSignInContext = (value: unknown): value is SignInContext => {
  if (!value || typeof value !== 'object') {
    return false;
  }

  return signInContextKeys.every((key) => hasOptionalStringProperty(value, key));
};

const getParsedUserAgentInfo = (userAgent?: string): ParsedUserAgentInfo => {
  if (!userAgent) {
    return {};
  }

  const { device, browser, os } = new UAParser(userAgent).getResult();
  const deviceModel = [device.vendor, device.model].filter(Boolean).join(' ') || undefined;

  return {
    browserName: browser.name,
    osName: os.name,
    deviceModel,
  };
};

const formatDeviceName = ({ browserName, osName, deviceModel }: ParsedUserAgentInfo) => {
  if (browserName && deviceModel) {
    return `${browserName} on ${deviceModel}`;
  }

  if (browserName && osName) {
    return `${browserName} on ${osName}`;
  }

  if (browserName) {
    return browserName;
  }

  if (deviceModel) {
    return deviceModel;
  }

  return osName;
};

const formatDeviceLocation = ({ country, city }: DeviceDisplayMetadata) => {
  const location = [city, country].filter(Boolean).join(', ');

  return location || undefined;
};

/** Derive reusable browser, operating-system, device, and location display information. */
export const getDeviceDisplayInfo = ({
  userAgent,
  country,
  city,
}: DeviceDisplayMetadata): DeviceDisplayInfo => {
  const parsed = getParsedUserAgentInfo(userAgent);

  return {
    name: formatDeviceName(parsed),
    location: formatDeviceLocation({ country, city }),
    city,
    country,
    ...parsed,
  };
};

export const getSessionDisplayInfo = (session: SessionWithLastSubmission): SessionDisplayInfo => {
  const signInContext = session.lastSubmission?.signInContext;

  if (!isSignInContext(signInContext)) {
    return {};
  }

  return {
    ...getDeviceDisplayInfo(signInContext),
    ip: signInContext.ip,
  };
};

/** With grants alone, every application has an issuance time. */
export function normalizeUserApplicationGrantGroups(
  grants: readonly UserApplicationGrant[]
): Array<UserApplicationGrantGroup & { readonly iat: number }>;
export function normalizeUserApplicationGrantGroups(
  grants: readonly UserApplicationGrant[],
  applicationConsents?: readonly UserApplicationConsent[]
): UserApplicationGrantGroup[];
export function normalizeUserApplicationGrantGroups(
  grants: readonly UserApplicationGrant[],
  applicationConsents: readonly UserApplicationConsent[] = []
): UserApplicationGrantGroup[] {
  const groups = new Map<string, UserApplicationGrantGroup>();

  for (const {
    id,
    payload: { clientId, iat },
    application,
  } of grants) {
    const group = groups.get(clientId);
    groups.set(clientId, {
      id: clientId,
      applicationId: clientId,
      applicationName: group?.applicationName ?? application.name,
      iat: Math.min(group?.iat ?? iat, iat),
      grantIds: [...(group?.grantIds ?? []), id],
      organizations: [],
    });
  }

  for (const { application, organizations } of applicationConsents) {
    const { id, name } = application;
    const group = groups.get(id);
    groups.set(id, {
      ...(group ?? { id, applicationId: id, applicationName: name, grantIds: [] }),
      organizations,
    });
  }

  return Array.from(groups.values()).toSorted(
    (previous, next) =>
      (next.iat ?? Number.NEGATIVE_INFINITY) - (previous.iat ?? Number.NEGATIVE_INFINITY)
  );
}
