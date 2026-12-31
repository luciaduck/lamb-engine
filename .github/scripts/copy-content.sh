#!/usr/bin/env bash
# Copies the site content into the project root, which is Gondola's content
# directory (content: . in gondola.yaml). In the deployment the content is a
# temporary copy of c/ of the private content repository, already filtered
# (deploy.yaml). For a local build it can be c/ itself.
#
# Directories are merged: c/personaggi/ adds its files to a personaggi/ that
# this repository already has. A file that exists on both sides is not
# copied: this repository's file wins, and a warning names it. A name that is
# a file on one side and a directory on the other stops the copy before
# anything is copied.
#
# Usage: bash .github/scripts/copy-content.sh <path to the content directory>
set -euo pipefail

if [ "$#" -ne 1 ]; then
  echo "usage: $0 <path to the content directory>" >&2
  exit 2
fi
content_dir=${1%/}
project_dir=$(cd "$(dirname "$0")/../.." && pwd)

if [ ! -d "$content_dir" ]; then
  echo "error: $content_dir is not a directory" >&2
  exit 1
fi

# Every entry of the content, at any depth, relative to its directory (such as
# personaggi/x.md).
entries=()
while IFS= read -r -d '' entry; do
  entries+=("${entry#"$content_dir"/}")
done < <(find "$content_dir" -mindepth 1 -print0 | sort -z)
if [ "${#entries[@]}" -eq 0 ]; then
  echo "error: $content_dir is empty, so there is no content to build" >&2
  exit 1
fi

# First pass, copying nothing: a directory of one side must not be a file
# (or a link) of the other, because one of them would be lost.
conflicts=()
for entry in "${entries[@]}"; do
  source="$content_dir/$entry"
  target="$project_dir/$entry"
  if [ ! -e "$target" ] && [ ! -L "$target" ]; then
    continue
  fi
  source_is_dir=false
  target_is_dir=false
  if [ -d "$source" ] && [ ! -L "$source" ]; then source_is_dir=true; fi
  if [ -d "$target" ] && [ ! -L "$target" ]; then target_is_dir=true; fi
  if [ "$source_is_dir" != "$target_is_dir" ]; then
    conflicts+=("$entry")
  fi
done
if [ "${#conflicts[@]}" -gt 0 ]; then
  echo "error: these names are a directory on one side and a file on the other, so they cannot be merged; please rename them in the content repository:" >&2
  printf '  %s\n' "${conflicts[@]}" >&2
  exit 1
fi

# Second pass: create the missing directories and copy the files that this
# repository does not have. find lists a directory before its contents.
copied=0
skipped=()
for entry in "${entries[@]}"; do
  source="$content_dir/$entry"
  target="$project_dir/$entry"
  if [ -d "$source" ] && [ ! -L "$source" ]; then
    mkdir -p "$target"
  elif [ -e "$target" ] || [ -L "$target" ]; then
    skipped+=("$entry")
  else
    # -P copies a link as a link: Gondola then refuses it with a clear error.
    cp -P "$source" "$target"
    copied=$((copied + 1))
  fi
done

for entry in "${skipped[@]}"; do
  # The ::warning:: line shows on the summary of a GitHub Actions run.
  echo "::warning title=Content file not copied::$entry exists in both repositories; the site repository's file was kept"
done
echo "copied $copied files from $content_dir into the project root; kept ${#skipped[@]} files of the project instead"
