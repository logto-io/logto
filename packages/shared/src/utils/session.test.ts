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
  it('merges organizations once per application and keeps consent-only apps in order at the end', () => {
    const taskBoard = { id: 'app-taskboard', name: 'TaskBoard' };
    const notes = { id: 'app-notes', name: 'Notes' };
    const wiki = { id: 'app-wiki', name: 'Wiki' };
    const calendar = { id: 'app-calendar', name: 'Calendar' };
    const engineering = { id: 'org-engineering', name: 'Engineering' };
    const marketing = { id: 'org-marketing', name: 'Marketing' };

    expect(
      normalizeUserApplicationGrantGroups(
        [
          {
            id: 'grant-phone',
            payload: { clientId: taskBoard.id, iat: 300 },
            application: taskBoard,
          },
          { id: 'grant-notes', payload: { clientId: notes.id, iat: 200 }, application: notes },
          {
            id: 'grant-laptop',
            payload: { clientId: taskBoard.id, iat: 100 },
            application: taskBoard,
          },
        ],
        [
          { application: wiki, organizations: [marketing] },
          { application: taskBoard, organizations: [engineering, marketing] },
          { application: calendar, organizations: [engineering] },
        ]
      )
    ).toStrictEqual([
      {
        id: notes.id,
        applicationId: notes.id,
        applicationName: notes.name,
        iat: 200,
        grantIds: ['grant-notes'],
        organizations: [],
      },
      {
        id: taskBoard.id,
        applicationId: taskBoard.id,
        applicationName: taskBoard.name,
        iat: 100,
        grantIds: ['grant-phone', 'grant-laptop'],
        organizations: [engineering, marketing],
      },
      {
        id: wiki.id,
        applicationId: wiki.id,
        applicationName: wiki.name,
        grantIds: [],
        organizations: [marketing],
      },
      {
        id: calendar.id,
        applicationId: calendar.id,
        applicationName: calendar.name,
        grantIds: [],
        organizations: [engineering],
      },
    ]);
  });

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
        organizations: [],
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
        organizations: [],
      },
      {
        id: 'app-1',
        applicationId: 'app-1',
        applicationName: 'App One',
        iat: 100,
        grantIds: ['grant-1'],
        organizations: [],
      },
    ]);
  });
});
