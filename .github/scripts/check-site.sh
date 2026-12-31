#!/usr/bin/env bash
# Checks the built site before it is published, and stops the deployment if
# the content made a file that could do more than show a page. A page can
# choose the name of its output file with "permalink", so checking the names
# of the source files is not enough.
#
# Refused, unless the same file with the same contents is in this repository:
#   - a hidden file, or a file in a hidden directory, at any depth;
#   - everything in functions/ and _worker.js (server code for Cloudflare);
#   - any other file at the top of the site that is not .html, such as
#     _redirects, _headers, _routes.json, wrangler.toml or package.json.
#     robots.txt and sitemap.xml are fine: Gondola can write them itself.
# Always refused: .git at any depth, because its settings can start commands
# when the site is published, and anything that is not a file or a directory.
#
# To publish such a file (a _redirects, for example), add it to this
# repository and to output.passthrough in gondola.yaml.
#
# Usage: bash check-site.sh <copy of this repository, made before the content
#        was added> <path to _site/>
set -euo pipefail

if [ "$#" -ne 2 ]; then
  echo "usage: $0 <clean copy of the repository> <path to _site/>" >&2
  exit 2
fi
clean_dir=${1%/}
site_dir=${2%/}
for dir in "$clean_dir" "$site_dir"; do
  if [ ! -d "$dir" ]; then
    echo "error: $dir is not a directory" >&2
    exit 2
  fi
done

shopt -s nocasematch # .GIT and Functions/ count too

# Listed to a file first, so that an error of find stops the script.
list=$(mktemp)
trap 'rm -f "$list"' EXIT
find "$site_dir" -mindepth 1 ! -type d -print0 > "$list"

refused=0
while IFS= read -r -d '' file; do
  name=${file#"$site_dir"/}
  always=false
  suspect=false
  if [ -L "$file" ] || [ ! -f "$file" ]; then always=true; fi
  case "/$name/" in
    */.git/*) always=true ;;
    */.*) suspect=true ;;
    /functions/* | /_worker.js/*) suspect=true ;;
  esac
  case "$name" in
    */*) ;;
    *.html | robots.txt | sitemap.xml) ;;
    *) suspect=true ;;
  esac
  if [ "$always" = false ]; then
    if [ "$suspect" = false ]; then continue; fi
    if [ -f "$clean_dir/$name" ] && cmp --silent "$clean_dir/$name" "$file"; then
      continue
    fi
  fi
  # %q keeps a strange name on one line.
  printf '::error title=File refused, site not published::%q\n' "$name"
  refused=$((refused + 1))
done < "$list"

if [ "$refused" -gt 0 ]; then
  echo "error: $refused refused files in the built site; look for a \"permalink\" in the content that makes them" >&2
  exit 1
fi
echo "the built site has no refused files"
