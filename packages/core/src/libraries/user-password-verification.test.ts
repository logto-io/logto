import { UsersPasswordEncryptionMethod } from '@logto/schemas';

import { isPasswordDigestCostAllowed, isPasswordValid } from './user-password-verification.js';

const { Argon2id, Bcrypt } = UsersPasswordEncryptionMethod;

// Digests of `password` from hash-wasm, at `m=1024,t=1024,p=1` and at cost 14.
const argon2Digest = (parameters: string) =>
  `$argon2id$v=19$${parameters}$bG9ndG8tY29zdC1saW1pdA$NiWLcsvht1ppsnnvMLGKKSmS7CkkLhQA2tNpT9et3UE`;
const bcryptDigest = (cost: string) =>
  `$2a$${cost}$ZE7lbE6rW07xbAzqYUznb.shiAITZftY4qEGPLwu3jzVM6XEwpLEy`;

describe('isPasswordDigestCostAllowed()', () => {
  it.each(['m=131072,t=8,p=1', 'm=8,t=131072,p=1', 'm=4096,t=256,p=255'])(
    'allows an Argon2 digest with %s',
    (parameters) => {
      expect(isPasswordDigestCostAllowed(Argon2id, argon2Digest(parameters))).toBe(true);
    }
  );

  it.each([
    'm=131073,t=1,p=1',
    'm=131072,t=9,p=1',
    'm=8,t=131073,p=1',
    'm=4096,t=1,p=256',
    't=1,m=8,p=1',
    'm=16,t=0,p=1',
    'm=16,t=2,p=0',
    'm=15,t=2,p=2',
  ])('refuses an Argon2 digest with %s', (parameters) => {
    expect(isPasswordDigestCostAllowed(Argon2id, argon2Digest(parameters))).toBe(false);
  });

  it.each([
    ['c2FsdHNhbHQ', 'aGFzaA', true],
    ['c2FsdHNhbA', 'aGFzaA', false],
    ['c2FsdHNhbHQ', 'aGFzh', false],
  ])('checks the Argon2 salt %s and hash %s lengths', (salt, hash, expected) => {
    const digest = `$argon2id$v=19$m=16,t=2,p=1$${salt}$${hash}`;

    expect(isPasswordDigestCostAllowed(Argon2id, digest)).toBe(expected);
  });

  it('allows Bcrypt costs from 4 to 14', () => {
    expect(isPasswordDigestCostAllowed(Bcrypt, bcryptDigest('04'))).toBe(true);
    expect(isPasswordDigestCostAllowed(Bcrypt, bcryptDigest('14'))).toBe(true);
    expect(isPasswordDigestCostAllowed(Bcrypt, bcryptDigest('03'))).toBe(false);
    expect(isPasswordDigestCostAllowed(Bcrypt, bcryptDigest('15'))).toBe(false);
  });
});

describe('isPasswordValid()', () => {
  it.each([
    [Argon2id, argon2Digest('m=1024,t=1024,p=1')],
    [Bcrypt, bcryptDigest('14')],
  ])(
    'verifies a %s digest at the cost limits',
    async (passwordEncryptionMethod, passwordEncrypted) => {
      await expect(
        isPasswordValid({ password: 'password', passwordEncrypted, passwordEncryptionMethod })
      ).resolves.toBe(true);
    },
    15_000
  );
});
