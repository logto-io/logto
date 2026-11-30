import { type BuildIntegrityStatus } from '@logto/schemas';
import { type Optional } from '@silverhand/essentials';

import { EnvSet } from '#src/env-set/index.js';

import { verifyBuildIntegrity } from './verify.js';

const hasTestOverride = () =>
  Boolean(EnvSet.values.buildManifestPublicKey) || Boolean(EnvSet.values.buildManifestRoot);

/**
 * Verifies the Logto release build manifest once in the background after startup and caches the
 * status in memory so Management API reads never perform disk I/O on the request path.
 */
export default class BuildIntegrityChecker {
  static shared = new BuildIntegrityChecker();

  #status?: BuildIntegrityStatus;
  #checking?: Promise<void>;
  #generation = 0;

  /**
   * Start background verification if applicable for the current environment.
   *
   * Skipped on Logto Cloud and in local development unless explicit test overrides are configured.
   */
  start() {
    // Self-hosted build integrity notice
    if (!EnvSet.values.isDevFeaturesEnabled || EnvSet.values.isCloud) {
      return;
    }

    if (!EnvSet.values.isProduction && !EnvSet.values.isIntegrationTest && !hasTestOverride()) {
      return;
    }

    if (this.#status !== undefined || this.#checking) {
      return;
    }

    const generation = this.#generation;
    const checking = this.#run(generation);
    this.#checking = checking;
    void this.#clearChecking(checking);
  }

  /**
   * Read the cached build integrity status synchronously, or `undefined` if verification was
   * skipped or has not finished yet.
   */
  getStatus(): Optional<BuildIntegrityStatus> {
    return this.#status;
  }

  /** Reset cached state for tests. */
  reset() {
    this.#generation += 1;
    this.#status = undefined;
    this.#checking = undefined;
  }

  /** Wait for an in-flight background check to finish and return its cached status. */
  async waitForCheck(): Promise<Optional<BuildIntegrityStatus>> {
    await this.#checking;
    return this.#status;
  }

  async #run(generation: number) {
    const status = await verifyBuildIntegrity();

    if (this.#generation === generation) {
      this.#status = status;
    }
  }

  async #clearChecking(checking: Promise<void>) {
    try {
      await checking;
    } finally {
      if (this.#checking === checking) {
        this.#checking = undefined;
      }
    }
  }
}
