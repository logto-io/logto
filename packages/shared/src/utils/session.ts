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

export type UserApplicationGrantOrganization = {
  readonly id: string;
  readonly name: string;
};

type UserApplicationGrant = {
  readonly id: string;
  readonly payload: {
    readonly clientId: string;
    readonly iat: number;
  };
  readonly application: {
    readonly id: string;
    readonly name: string;
  };
  readonly organizations?: readonly UserApplicationGrantOrganization[];
};

export type UserApplicationGrantGroup = {
  readonly id: string;
  readonly applicationId: string;
  readonly applicationName: string;
  readonly iat: number;
  readonly grantIds: string[];
  readonly organizations?: UserApplicationGrantOrganization[];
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

const mergeGrantOrganizations = (
  existing: Map<string, UserApplicationGrantOrganization> | undefined,
  organizations: readonly UserApplicationGrantOrganization[] | undefined
): Map<string, UserApplicationGrantOrganization> | undefined => {
  if (!organizations) {
    return existing;
  }

  const merged = existing ? new Map(existing) : new Map<string, UserApplicationGrantOrganization>();

  for (const organization of organizations) {
    if (!merged.has(organization.id)) {
      merged.set(organization.id, {
        id: organization.id,
        name: organization.name,
      });
    }
  }

  return merged;
};

export const normalizeUserApplicationGrantGroups = (
  grants: readonly UserApplicationGrant[]
): UserApplicationGrantGroup[] => {
  const groupedByApplicationId = new Map<
    string,
    {
      applicationName: string;
      iat: number;
      grantIds: string[];
      organizations?: Map<string, UserApplicationGrantOrganization>;
    }
  >();

  for (const grant of grants) {
    const group = groupedByApplicationId.get(grant.payload.clientId);

    if (!group) {
      groupedByApplicationId.set(grant.payload.clientId, {
        applicationName: grant.application.name,
        iat: grant.payload.iat,
        grantIds: [grant.id],
        organizations: mergeGrantOrganizations(undefined, grant.organizations),
      });
      continue;
    }

    groupedByApplicationId.set(grant.payload.clientId, {
      applicationName: group.applicationName,
      iat: Math.min(group.iat, grant.payload.iat),
      grantIds: [...group.grantIds, grant.id],
      organizations: mergeGrantOrganizations(group.organizations, grant.organizations),
    });
  }

  return Array.from(groupedByApplicationId.entries())
    .map(([applicationId, group]) => ({
      id: applicationId,
      applicationId,
      applicationName: group.applicationName,
      iat: group.iat,
      grantIds: group.grantIds,
      ...(group.organizations
        ? { organizations: Array.from(group.organizations.values()) }
        : undefined),
    }))
    .toSorted((previous, next) => next.iat - previous.iat);
};
