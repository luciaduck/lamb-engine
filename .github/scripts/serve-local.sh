#!/usr/bin/env bash
# Opens a shell in /tmp/lamb-build: a copy of the site together with the
# private content (stories and pictures), ready for Gondola. Leaving that
# shell deletes the copy, so the content never enters this repository.
#
#   .github/scripts/serve-local.sh
#   gondola serve      (g + Enter to rebuild, q + Enter to quit)
#   exit               (deletes the copy)
#
# While the shell is open, the copy follows every change of the site and of
# the content by itself, within about a second: save a file, then type
# g + Enter. Never edit the files in /tmp/lamb-build: they are replaced.
#
# Usage: .github/scripts/serve-local.sh [path to c/]
# Without a path it uses ../nelfierosguardodellatigre/c, beside this repository.
set -euo pipefail

build_dir=/tmp/lamb-build
lock_name=.serve-local.lock
project_dir=$(cd "$(dirname "$0")/../.." && pwd)
content_dir=${1:-$project_dir/../nelfierosguardodellatigre/c}

if [ ! -d "$content_dir" ]; then
  echo "error: $content_dir is not a directory; give the path to the content's c/ directory" >&2
  exit 1
fi
content_dir=$(cd "$content_dir" && pwd)

# Copies the given directories, merged, into the copy, and deletes what they
# no longer have. A file in more than one comes from the first. _site/ stays,
# so a running server keeps working.
sync_copy() {
  rsync -a --delete --no-perms --exclude=/.git/ --exclude=/_site/ --exclude=/_site.temp/ \
    --exclude=/local-content-lamb --exclude="/$lock_name" "$@" "$build_dir/"
}

# Keeps the copy up to date until the script ends. An error is shown once.
watch_changes() {
  local error last_error=""
  trap 'exit 0' TERM # after the running rsync, not in the middle of it
  while sleep .5 && kill -0 "$$" 2>/dev/null; do
    if error=$(sync_copy "$project_dir/" "$content_dir/" 2>&1); then
      last_error=""
    elif [ "$error" != "$last_error" ]; then
      printf '\nserve-local: the copy could not be updated:\n%s\n' "$error" >&2
      last_error=$error
    fi
  done
}

watcher=""
clean_up() {
  if [ -n "$watcher" ]; then
    kill "$watcher" 2>/dev/null || true
    wait "$watcher" 2>/dev/null || true
  fi
  cd /
  rm -rf -- "$build_dir"
}

# Only this user can read the copy: it holds the private content.
mkdir -p "$build_dir"
chmod 700 "$build_dir"

# One session at a time: the lock lasts as long as this script.
exec 9>"$build_dir/$lock_name"
if ! flock -n 9; then
  echo "serve-local is already open in another terminal, and it updates the copy by itself."
  echo "Just type g + Enter where Gondola is serving."
  exit 0
fi
trap clean_up EXIT

# The first time as the deployment does, which also names the conflicts.
sync_copy "$project_dir/"
bash "$build_dir/.github/scripts/copy-content.sh" "$content_dir"

watch_changes </dev/null 9>&- &
watcher=$!

echo
echo "Ready, in $build_dir. Type:"
echo "  gondola serve   to see the site; after a change, g + Enter is enough"
echo "  exit            when you finish: it deletes this copy"
cd "$build_dir"
# The shell's own exit status does not matter; 9>&- keeps the lock out of it.
"${SHELL:-bash}" -i 9>&- || true
echo "Deleting $build_dir"
