import { execSync } from 'node:child_process';

const cmd = ['pnpm changeset version', ...process.argv.slice(2)].join(' ');

// Inherit stdio so a failing step's full output reaches the CI log; buffering it and printing it
// right before `process.exit()` loses the unflushed tail.
const run = (command) => {
  try {
    execSync(command, { stdio: 'inherit' });
  } catch (error) {
    process.exit(error.status ?? 1);
  }
};

console.log(cmd);

run(cmd);

// Manually run lifecycle script since changesets didn't
run(`pnpm -r run version`);

// Align the Helm chart's `appVersion` with the bumped core version
run(`node .scripts/helm/sync-chart-version.js`);

// Sanity check for prepublish scripts
run(`pnpm -r prepack`);

// Note: We deliberately move the lockfile update before `prepublishOnly` to ensure the lockfile
// is always updated after version bump and before publishing, so that Docker build and other CI
// tasks can always get the latest lockfile. This is required for `@logto/api` package which has
// Docker Compose file and needs to be built in CI.

// Update lockfile
run(`pnpm i --no-frozen-lockfile`);

// Sanity check for prepublish scripts
run(`pnpm -r prepublishOnly`);

// Show Git changes
run(`git status`);
