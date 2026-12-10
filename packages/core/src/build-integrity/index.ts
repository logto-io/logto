import { type BuildIntegrityStatus } from '@logto/schemas';
import { type Optional } from '@silverhand/essentials';

import { EnvSet } from '#src/env-set/index.js';

import { verifyBuildIntegrity } from './verify.js';

/**
 * Verifies the Logto release build manifest once in the background and caches the status in memory
 * so Management API reads never perform disk I/O on the request path.
 */
export default class BuildIntegrityChecker {
  static shared = new BuildIntegrityChecker();

  #status?: BuildIntegrityStatus;
  #checking?: Promise<void>;

  /**
   * Start background verification if applicable for the current environment.
   *
   * Skipped on Logto Cloud and in local development unless `BUILD_MANIFEST_ROOT` is configured.
   */
  async start(): Promise<void> {
    if (EnvSet.values.isCloud) {
      return;
    }

    if (
      !EnvSet.values.isProduction &&
      !EnvSet.values.isIntegrationTest &&
      !EnvSet.values.buildManifestRoot
    ) {
      return;
    }

    this.#checking ??= this.#run();
    await this.#checking;
  }

  /**
   * Read the cached build integrity status synchronously, or `undefined` if verification was
   * skipped, failed unexpectedly, or has not finished yet.
   */
  getStatus(): Optional<BuildIntegrityStatus> {
    return this.#status;
  }

  async #run(): Promise<void> {
    this.#status = await verifyBuildIntegrity();
  }
}
