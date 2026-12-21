#!/usr/bin/env bash
set -euo pipefail

version=$1
[[ $version =~ ^(0|[1-9][0-9]*)\.(0|[1-9][0-9]*)\.(0|[1-9][0-9]*)$ ]]
stage=$(mktemp -d)
trap 'rm -rf "$stage"' EXIT
root="$stage/matato-skills"
mkdir "$root"
# The eval skill resolves its runner and benchmark inputs from the plugin root.
cp -R .agents skills eval incubation package.json "$root/"
rm -f "$root/skills/.DS_Store"
jq --arg version "$version" '.version = $version' plugin.json > "$root/plugin.json"
tar -czf "matato-skills-$version.tar.gz" -C "$stage" matato-skills
