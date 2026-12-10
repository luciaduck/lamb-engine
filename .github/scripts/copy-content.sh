#!/usr/bin/env bash
# Copies the site content (the c/ directory of the private content repository)
# into the project root, which is Gondola's content directory (content: . in
# gondola.yaml). It stops instead of overwriting anything of this repository.
#
# Usage: bash .github/scripts/copy-content.sh <path to c/>
set -euo pipefail

if [ "$#" -ne 1 ]; then
  echo "usage: $0 <path to the c/ directory of the content repository>" >&2
  exit 2
fi
content_dir=$1
project_dir=$(cd "$(dirname "$0")/../.." && pwd)

if [ ! -d "$content_dir" ]; then
  echo "error: $content_dir is not a directory" >&2
  exit 1
fi

shopt -s nullglob dotglob
entries=("$content_dir"/*)
if [ "${#entries[@]}" -eq 0 ]; then
  echo "error: $content_dir is empty, so there is no content to build" >&2
  exit 1
fi

# Checking the top level is enough: an entry whose name is free brings only
# new files with it.
clashes=()
for entry in "${entries[@]}"; do
  name=$(basename "$entry")
  if [ -e "$project_dir/$name" ] || [ -L "$project_dir/$name" ]; then
    clashes+=("$name")
  fi
done
if [ "${#clashes[@]}" -gt 0 ]; then
  echo "error: these names in $content_dir already exist in the project, and copying would overwrite them; please rename them in the content repository:" >&2
  printf '  %s\n' "${clashes[@]}" >&2
  exit 1
fi

cp -R "${entries[@]}" "$project_dir/"
echo "copied ${#entries[@]} entries from $content_dir into the project root"
