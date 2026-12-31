import { UsersPasswordEncryptionMethod } from '@logto/schemas';
import { argon2Verify, bcryptVerify, md5, sha1, sha256 } from 'hash-wasm';

import RequestError from '#src/errors/RequestError/index.js';
import { legacyVerify } from '#src/utils/password.js';

/**
 * Precomputed Argon2i hash for decoy verification. Matches `encryptPassword` defaults
 * (see `packages/core/src/workers/tasks/argon2i.ts`: iterations=8, memorySize=8*1024,
 * parallelism=1). Derived from `logto-decoy-do-not-use` with a fixed salt; never
 * accepted as a valid password.
 */
export const decoyArgon2Hash =
  '$argon2i$v=19$m=8192,t=8,p=1$bG9ndG8tZGVjb3ktc2FsdA$mH8wiuxK7kCjJZJRxvXCN5BxUczufmGgV1stRYErj6w';

const invalidCredentialsError = () =>
  new RequestError({ code: 'session.invalid_credentials', status: 422 });

/**
 * Cost limits for Argon2 and Bcrypt digests. Verification runs on the main thread, so they keep one
 * verification to about a second while admitting the defaults of common password libraries.
 */
const argon2MemoryMax = 131_072; // KiB
/** Argon2 verification time grows with memory times iterations. */
const argon2CostMax = 1_048_576;
const argon2ParallelismMax = 255;
const bcryptCostMin = 4;
const bcryptCostMax = 14;

/**
 * `m`, `t`, `p` in the order the Argon2 reference decoder requires; hash-wasm accepts any order. The
 * salt and hash need at least 11 and 6 base64 characters, the 8 and 4 bytes Argon2 requires.
 */
const argon2DigestRegex =
  /^\$argon2(?:id|i|d)\$v=19\$m=(\d+),t=(\d+),p=(\d+)\$[\d+/A-Za-z]{11,}\$[\d+/A-Za-z]{6,}$/;
const bcryptDigestRegex = /^\$2[abxy]\$(\d{2})\$[\d./A-Za-z]{53}$/;

const isArgon2DigestAllowed = (passwordEncrypted: string): boolean => {
  const match = argon2DigestRegex.exec(passwordEncrypted);

  if (!match) {
    return false;
  }

  const memory = Number(match[1]);
  const iterations = Number(match[2]);
  const parallelism = Number(match[3]);

  return (
    iterations >= 1 &&
    parallelism >= 1 &&
    memory >= 8 * parallelism &&
    memory <= argon2MemoryMax &&
    memory * iterations <= argon2CostMax &&
    parallelism <= argon2ParallelismMax
  );
};

const isBcryptDigestAllowed = (passwordEncrypted: string): boolean => {
  const match = bcryptDigestRegex.exec(passwordEncrypted);

  if (!match) {
    return false;
  }

  const cost = Number(match[1]);

  return cost >= bcryptCostMin && cost <= bcryptCostMax;
};

/**
 * Whether verifying a password against the digest stays within the cost limits. An Argon2 or Bcrypt
 * digest that does not parse, or that hash-wasm would reject, is refused. Legacy PBKDF2 and SHA-crypt
 * expressions are checked when parsed.
 */
export const isPasswordDigestCostAllowed = (
  passwordEncryptionMethod: UsersPasswordEncryptionMethod,
  passwordEncrypted: string
): boolean => {
  switch (passwordEncryptionMethod) {
    case UsersPasswordEncryptionMethod.Argon2i:
    case UsersPasswordEncryptionMethod.Argon2id:
    case UsersPasswordEncryptionMethod.Argon2d: {
      return isArgon2DigestAllowed(passwordEncrypted);
    }
    case UsersPasswordEncryptionMethod.Bcrypt: {
      return isBcryptDigestAllowed(passwordEncrypted);
    }
    default: {
      return true;
    }
  }
};

/** Hash methods that reject wrong passwords much faster than Argon2i. */
const fastPasswordEncryptionMethods = new Set<UsersPasswordEncryptionMethod>([
  UsersPasswordEncryptionMethod.MD5,
  UsersPasswordEncryptionMethod.SHA1,
  UsersPasswordEncryptionMethod.SHA256,
  UsersPasswordEncryptionMethod.Legacy,
]);

export const shouldRunDecoyOnFailure = (
  passwordEncryptionMethod?: UsersPasswordEncryptionMethod
): boolean =>
  passwordEncryptionMethod === undefined ||
  fastPasswordEncryptionMethods.has(passwordEncryptionMethod);

export const runDecoyArgon2Verify = async (password: string): Promise<void> => {
  await argon2Verify({ password, hash: decoyArgon2Hash });
};

export const rejectInvalidCredentials = async (
  password: string,
  passwordEncryptionMethod?: UsersPasswordEncryptionMethod
): Promise<never> => {
  if (shouldRunDecoyOnFailure(passwordEncryptionMethod)) {
    await runDecoyArgon2Verify(password);
  }

  throw invalidCredentialsError();
};

type VerifyPasswordParams = {
  password: string;
  passwordEncrypted: string;
  passwordEncryptionMethod: UsersPasswordEncryptionMethod;
};

export const isPasswordValid = async ({
  password,
  passwordEncrypted,
  passwordEncryptionMethod,
}: VerifyPasswordParams): Promise<boolean> => {
  if (!isPasswordDigestCostAllowed(passwordEncryptionMethod, passwordEncrypted)) {
    return false;
  }

  switch (passwordEncryptionMethod) {
    case UsersPasswordEncryptionMethod.Argon2i:
    case UsersPasswordEncryptionMethod.Argon2id:
    case UsersPasswordEncryptionMethod.Argon2d: {
      return argon2Verify({ password, hash: passwordEncrypted });
    }
    case UsersPasswordEncryptionMethod.MD5: {
      return (await md5(password)) === passwordEncrypted;
    }
    case UsersPasswordEncryptionMethod.SHA1: {
      return (await sha1(password)) === passwordEncrypted;
    }
    case UsersPasswordEncryptionMethod.SHA256: {
      return (await sha256(password)) === passwordEncrypted;
    }
    case UsersPasswordEncryptionMethod.Bcrypt: {
      return bcryptVerify({ password, hash: passwordEncrypted });
    }
    case UsersPasswordEncryptionMethod.Legacy: {
      return legacyVerify(passwordEncrypted, password);
    }
  }
};
