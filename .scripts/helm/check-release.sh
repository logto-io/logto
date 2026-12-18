#!/usr/bin/env bash
set -euo pipefail

# Only a missing manifest is safe to treat as unpublished, never an auth or network error.
manifest_exists() {
  local repository=$1 tag=$2 scope=$3 token status
  token=$(curl -fsS -u "$GITHUB_ACTOR:$GH_TOKEN" \
    "https://ghcr.io/token?service=ghcr.io&scope=repository:logto-io/$repository:$scope" |
    jq -er .token) || { echo "::error::Could not get a GHCR token for $repository"; exit 1; }
  status=$(curl -sS --head -o /dev/null -w '%{http_code}' \
    -H "Authorization: Bearer $token" \
    -H 'Accept: application/vnd.oci.image.manifest.v1+json, application/vnd.oci.image.index.v1+json' \
    -H 'Accept: application/vnd.docker.distribution.manifest.list.v2+json, application/vnd.docker.distribution.manifest.v2+json' \
    "https://ghcr.io/v2/logto-io/$repository/manifests/$tag") || exit 1
  case "$status" in
    200) return 0 ;;
    404) return 1 ;;
    *) echo "::error::Could not check $repository:$tag (HTTP $status)"; exit 1 ;;
  esac
}

version=$(yq -er '.version' charts/logto/Chart.yaml)
app_version=$(yq -er '.appVersion' charts/logto/Chart.yaml)

if manifest_exists charts/logto "$version" pull,push; then
  if [[ $GITHUB_EVENT_NAME == push ]]; then
    echo "::error::Chart $version already exists. Bump the chart version before publishing changes."
    exit 1
  fi
  echo "Chart $version already exists, skipping"
  exit 0
fi

if ! manifest_exists logto "$app_version" pull; then
  echo "::warning::logto:$app_version is not published yet, so chart $version was skipped. If the release tag does not include chart $version, run Helm Release on master after the release."
  exit 0
fi

echo "version=$version" >> "$GITHUB_OUTPUT"
echo "app_version=$app_version" >> "$GITHUB_OUTPUT"
