import { describe, expect, it } from 'vitest';

import {
  getDeviceDisplayInfo,
  getSessionDisplayInfo,
  normalizeUserApplicationGrantGroups,
} from './session.js';

describe('getDeviceDisplayInfo()', () => {
  it.each([
    {
      name: 'Chrome on Apple Macintosh',
      userAgent:
        'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/125.0.0.0 Safari/537.36',
    },
    {
      name: 'Mobile Safari on Apple iPhone',
      userAgent:
        'Mozilla/5.0 (iPhone; CPU iPhone OS 17_5 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.5 Mobile/15E148 Safari/604.1',
    },
  ])('should derive $name from a common user agent', ({ name, userAgent }) => {
    expect(getDeviceDisplayInfo({ userAgent }).name).toBe(name);
  });

  it('should tolerate a malformed user agent and preserve available location metadata', () => {
    expect(
      getDeviceDisplayInfo({
        userAgent: '\u0000not-a-user-agent',
        city: 'Paris',
      })
    ).toEqual({
      browserName: undefined,
      city: 'Paris',
      country: undefined,
      deviceModel: undefined,
      location: 'Paris',
      name: undefined,
      osName: undefined,
    });
  });

  it('should return empty display fields when metadata is missing', () => {
    expect(getDeviceDisplayInfo({})).toEqual({
      browserName: undefined,
      city: undefined,
      country: undefined,
      deviceModel: undefined,
      location: undefined,
      name: undefined,
      osName: undefined,
    });
  });
});

describe('getSessionDisplayInfo()', () => {
  it('should parse user agent, location, and ip from sign-in context', () => {
    expect(
      getSessionDisplayInfo({
        lastSubmission: {
          signInContext: {
            ip: '192.0.2.1',
            city: 'San Francisco',
            country: 'US',
            userAgent:
              'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/125.0.0.0 Safari/537.36',
          },
        },
      })
    ).toMatchObject({
      browserName: 'Chrome',
      city: 'San Francisco',
      country: 'US',
      ip: '192.0.2.1',
      location: 'San Francisco, US',
      name: 'Chrome on Apple Macintosh',
      osName: 'macOS',
    });
  });

  it('should use the device model in the display name when it is available', () => {
    expect(
      getSessionDisplayInfo({
        lastSubmission: {
          signInContext: {
            userAgent:
              'Mozilla/5.0 (iPhone; CPU iPhone OS 17_5 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.5 Mobile/15E148 Safari/604.1',
          },
        },
      }).name
    ).toBe('Mobile Safari on Apple iPhone');
  });

  it('should return empty info when sign-in context is missing or invalid', () => {
    expect(getSessionDisplayInfo({ lastSubmission: null })).toEqual({});
    expect(
      getSessionDisplayInfo({
        lastSubmission: {
          signInContext: {
            ip: 123,
          },
        },
      })
    ).toEqual({});
  });
});

describe('normalizeUserApplicationGrantGroups()', () => {
  it('should group grants by client id and keep the earliest issued-at time', () => {
    expect(
      normalizeUserApplicationGrantGroups([
        {
          id: 'grant-1',
          payload: {
            clientId: 'app-1',
            iat: 200,
          },
          application: {
            id: 'app-1',
            name: 'App One',
          },
        },
        {
          id: 'grant-2',
          payload: {
            clientId: 'app-1',
            iat: 100,
          },
          application: {
            id: 'app-1',
            name: 'App One',
          },
        },
      ])
    ).toEqual([
      {
        id: 'app-1',
        applicationId: 'app-1',
        applicationName: 'App One',
        iat: 100,
        grantIds: ['grant-1', 'grant-2'],
      },
    ]);
  });

  it('should sort grant groups by issued-at time in descending order', () => {
    expect(
      normalizeUserApplicationGrantGroups([
        {
          id: 'grant-1',
          payload: {
            clientId: 'app-1',
            iat: 100,
          },
          application: {
            id: 'app-1',
            name: 'App One',
          },
        },
        {
          id: 'grant-2',
          payload: {
            clientId: 'app-2',
            iat: 300,
          },
          application: {
            id: 'app-2',
            name: 'App Two',
          },
        },
      ])
    ).toEqual([
      {
        id: 'app-2',
        applicationId: 'app-2',
        applicationName: 'App Two',
        iat: 300,
        grantIds: ['grant-2'],
      },
      {
        id: 'app-1',
        applicationId: 'app-1',
        applicationName: 'App One',
        iat: 100,
        grantIds: ['grant-1'],
      },
    ]);
  });

  it('should merge and deduplicate organizations across grants for the same application', () => {
    expect(
      normalizeUserApplicationGrantGroups([
        {
          id: 'grant-1',
          payload: {
            clientId: 'app-1',
            iat: 200,
          },
          application: {
            id: 'app-1',
            name: 'App One',
          },
          organizations: [
            { id: 'org-1', name: 'Org One' },
            { id: 'org-2', name: 'Org Two' },
          ],
        },
        {
          id: 'grant-2',
          payload: {
            clientId: 'app-1',
            iat: 100,
          },
          application: {
            id: 'app-1',
            name: 'App One',
          },
          organizations: [
            { id: 'org-2', name: 'Org Two' },
            { id: 'org-3', name: 'Org Three' },
          ],
        },
      ])
    ).toEqual([
      {
        id: 'app-1',
        applicationId: 'app-1',
        applicationName: 'App One',
        iat: 100,
        grantIds: ['grant-1', 'grant-2'],
        organizations: [
          { id: 'org-1', name: 'Org One' },
          { id: 'org-2', name: 'Org Two' },
          { id: 'org-3', name: 'Org Three' },
        ],
      },
    ]);
  });

  it('should preserve empty organizations array and omit organizations when absent on all grants', () => {
    const groups = normalizeUserApplicationGrantGroups([
      {
        id: 'grant-3p-empty',
        payload: {
          clientId: 'app-3p',
          iat: 300,
        },
        application: {
          id: 'app-3p',
          name: 'Third-Party App',
        },
        organizations: [],
      },
      {
        id: 'grant-cimd',
        payload: {
          clientId: 'https://client.example.com/oauth/metadata.json',
          iat: 200,
        },
        application: {
          id: 'https://client.example.com/oauth/metadata.json',
          name: 'CIMD App',
        },
      },
      {
        id: 'grant-mixed-1',
        payload: {
          clientId: 'app-mixed',
          iat: 150,
        },
        application: {
          id: 'app-mixed',
          name: 'Mixed App',
        },
      },
      {
        id: 'grant-mixed-2',
        payload: {
          clientId: 'app-mixed',
          iat: 100,
        },
        application: {
          id: 'app-mixed',
          name: 'Mixed App',
        },
        organizations: [{ id: 'org-1', name: 'Org One' }],
      },
    ]);

    expect(groups).toEqual([
      {
        id: 'app-3p',
        applicationId: 'app-3p',
        applicationName: 'Third-Party App',
        iat: 300,
        grantIds: ['grant-3p-empty'],
        organizations: [],
      },
      {
        id: 'https://client.example.com/oauth/metadata.json',
        applicationId: 'https://client.example.com/oauth/metadata.json',
        applicationName: 'CIMD App',
        iat: 200,
        grantIds: ['grant-cimd'],
      },
      {
        id: 'app-mixed',
        applicationId: 'app-mixed',
        applicationName: 'Mixed App',
        iat: 100,
        grantIds: ['grant-mixed-1', 'grant-mixed-2'],
        organizations: [{ id: 'org-1', name: 'Org One' }],
      },
    ]);
    expect(Object.keys(groups[1] ?? {})).not.toContain('organizations');
  });
});
