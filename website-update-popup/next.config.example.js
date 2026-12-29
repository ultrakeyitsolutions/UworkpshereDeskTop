// Merge the buildId code and the env line into your existing next.config file.
const { execSync } = require("child_process");

function getBuildId() {
  // Set BUILD_ID yourself if you build in Docker or without git.
  const id = process.env.BUILD_ID || process.env.VERCEL_GIT_COMMIT_SHA;
  return id || execSync("git rev-parse HEAD").toString().trim();
}

module.exports = {
  env: { NEXT_PUBLIC_BUILD_ID: getBuildId() },
};
