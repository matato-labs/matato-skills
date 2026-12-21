#!/usr/bin/env bash
set -euo pipefail

export GH_REPO="$GITHUB_REPOSITORY"
[[ $(git rev-parse HEAD) == "$TESTED_SHA" ]]
main=$(gh api "repos/$GH_REPO/git/ref/heads/main" --jq .object.sha)
if [[ $main != "$TESTED_SHA" ]]; then
  echo 'Skipping superseded CI run'
  exit 0
fi

tag=$(node .github/release/version.mjs)
version=${tag#v}
asset="matato-skills-$version.tar.gz"
state=$(gh api --paginate "repos/$GH_REPO/releases?per_page=100" \
  --jq ".[] | select(.tag_name == \"$tag\") | [.draft, .target_commitish] | @tsv")
if [[ -n $state ]]; then
  [[ $(git rev-parse "refs/tags/$tag^{commit}") == "$TESTED_SHA" ]]
  if [[ $state == false$'\t'* ]]; then
    echo "$tag is already published"
    exit 0
  fi
  [[ $state == true$'\t'"$TESTED_SHA" ]]
fi

bash .github/release/package.sh "$version"
if ! git show-ref --verify --quiet "refs/tags/$tag"; then
  gh api --method POST "repos/$GH_REPO/git/refs" -f ref="refs/tags/$tag" -f sha="$TESTED_SHA" --silent
fi
remote=$(gh api "repos/$GH_REPO/git/ref/tags/$tag" --jq .object.sha)
[[ $remote == "$TESTED_SHA" ]]
if [[ -z $state ]]; then
  gh release create "$tag" --draft --verify-tag --target "$TESTED_SHA" --generate-notes \
    --title "Matato Skills $tag" --notes "Extract \`$asset\`, run \`codex plugin marketplace add ./matato-skills\` and then \`codex plugin add matato-skills@matato\`. Keep the extracted directory."
fi
gh release upload "$tag" "$asset" --clobber
gh release edit "$tag" --draft=false
