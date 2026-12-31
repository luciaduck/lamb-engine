# lamb: the lamboston site

This repository builds "Il mondo di lamboston" (https://www.lamboston.com/), a
personal site in Italian, with **Gondola**, a static site generator written by
Lucia, who maintains this repository and reviews everything you write.

- `_CONTEXT.md` holds the state of the site: what every file is for, what is
  a placeholder, and the open points. Read it before changing anything.
- This file explains how to work here and the Gondola rules you need. Gondola
  has little public documentation yet, so do not guess its behavior from other
  generators (Eleventy, Jekyll, Hugo): the rules below are the real ones.

## Working agreement

1. **Never use git.** No `git` command of any kind: no commits, branches,
   staging or pushes. Lucia reviews the work and commits it herself.
2. **Colors and layout design belong to Lucia.** Do not choose the palette or
   redesign pages on your own. The mockups in `_drafts/` show the intended
   result; their colors are rough and "NOT final".
3. **Ask before deciding anything visible** (text, names, URLs, page
   structure) that `_CONTEXT.md` or Lucia has not settled. Offer options and
   say which one you recommend and why.
4. **Site text is Italian** (`lang="it"`); code, comments and file names are
   English.
5. When a change settles an open point in `_CONTEXT.md`, update that file in
   the same change.

## Commands

```sh
gondola ride      # build the site into _site/ (CSS compressed)
gondola serve     # build and serve at http://localhost:1094 (CSS expanded); type g + Enter to rebuild, q + Enter to quit
gondola --version
```

- **Gondola v0.4.1 or newer** is required: up to v0.4.0, `passthrough:
  [assets/]` copied the `.scss` files raw instead of compiling them. Install
  with `go install github.com/luciaduck/gondola/cmd/gondola@latest` (Go 1.27+).
- **Dart Sass 1.63.0 or newer** must be in `PATH` as `sass`, from
  https://sass-lang.com/install. The npm `sass` package does not work.
- Check your work by building and reading `_site/`. Every build first deletes
  `_site/`; a failed build leaves `_site.temp/` for inspection. Both are
  ignored by git.

### Local build with the content

A build in the checkout has no stories and no pictures (they are in the
content repository), so the covers and the cards look broken. To see the whole
site, from this repository:

```sh
.github/scripts/serve-local.sh   # prepares /tmp/lamb-build and opens a shell there
gondola serve                    # g + Enter to rebuild, q + Enter to quit
exit                             # deletes /tmp/lamb-build
```

- It runs from any folder and any shell (its first line picks bash); do not
  `source` it. The content is `../nelfierosguardodellatigre/c`, or the path
  given as argument.
- While its shell is open, the script keeps the copy updated by itself (site
  and content, within about a second): after a change, `g` + Enter is enough.
- Edit the files here, never in `/tmp/lamb-build`.
- It also leaves out `local-content-lamb` (see the next section).
- It is for Lucia's terminal: it opens an interactive shell. Claude builds in
  the session scratchpad with `rsync` and `copy-content.sh` instead.

### Known problem: the build fails in Lucia's checkout

Lucia's checkout has `local-content-lamb`, a symbolic link to her private
content repository (ignored by git). With `content: .`, Gondola walks the
whole repository and refuses symbolic links:

```
error: local-content-lamb is a symbolic link; Gondola does not follow links, so please replace it with the file or directory itself
```

Do not delete, move or replace the link. To build, copy the repository
without it into a temporary directory and build there:

```sh
rsync -a --exclude=/.git/ --exclude=/local-content-lamb ./ "$TMPDIR/lamb-build/"
cd "$TMPDIR/lamb-build" && gondola ride
```

A fresh clone has no link and builds in place.

## Deployment

The build runs here. `.github/workflows/deploy.yaml` runs on every push to
`main`, and by hand ("Run workflow"); the content repository starts it the
same way as by hand, through the API (`workflow_dispatch`).
The private repository `luciaduck/tigersend` holds the built site on its
branch `main`, for Cloudflare Pages.
(Written 2026-12-31. Until Lucia pushes it, the old flow is online: the
content passes through tigersend's branch `content`.)

1. The content repository (`lamboston/nelfierosguardodellatigre`) only asks for
   a build, when `c/` changes. Its workflow is kept here as
   `.github/content-repo/send-content.yaml` (not run here).
2. `deploy.yaml` checks out `c/` into `_content-repo/` with a read-only key;
   `a/` (documents) and `b/` (drafts) are never checked out. It drops hidden
   files, scripts, `gondola.yaml` and `.squero` files, with a warning.
3. `.github/scripts/copy-content.sh` copies the result into the project root,
   which is Gondola's content directory: `c/racconti/x.md` becomes
   `/racconti/x.html`. Directories are merged (`c/personaggi/` adds its files
   to this repository's `personaggi/`). A file that exists on both sides is
   not copied: this repository's file wins, and the run shows a warning naming
   it. A name that is a file on one side and a directory on the other stops
   the script, copying nothing.
4. It installs Gondola (from source, pinned in `GONDOLA_VERSION`) and Dart Sass
   (pinned, checksum-checked), and runs `gondola ride`.
5. `.github/scripts/check-site.sh` stops the deployment if `_site/` has files
   that only this repository may make (`_redirects`, `_headers`, `functions/`,
   hidden files...): a content page can name any output file with `permalink`.
   To add one, put it here and in `passthrough`.
6. It force-pushes `_site/` alone, as a single commit, to tigersend.

Secrets here: `CONTENT_DEPLOY_KEY` (reads the content repository) and
`TIGERSEND_DEPLOY_KEY` (writes to tigersend). The content repository has only
`LAMB_DISPATCH_TOKEN` to start the build, a token limited to this repository
with "Actions: Read and write" and no access to the code.

The content is copied only on GitHub's throwaway build machine: it is never
committed to this repository, whose license does not cover it (the texts
belong to their author). Never add files from `c/` here.

The root is the content directory on purpose: Gondola compiles Sass entry
points only inside the content directory, so with the content in a
subdirectory the stylesheets in `assets/styles/` would be dropped without an
error (a known Gondola bug).

The drafts have a preview of their own on the writer's computer: `b/` of the
content repository is a small Gondola project, with a simplified copy of
`base`, `free`, `page`, `book`, `diario` and `character`, the fonts, `note.js`,
`alias.squero` and the compiled `main.css` and `note.css`. Nothing updates it:
after a visible change to those files here, tell Lucia that the copy is old.

Pages from `c/` get the default layout `free` unless they set `layout`.

## Gondola in short

### What becomes a page

- With `content: .`, every `.html`, `.htm`, `.md` and `.markdown` file in the
  repository is a page: `index.html` becomes `_site/index.html`, `about.md`
  becomes `_site/about.html` (`routing: file`). A `README.md` or `NOTES.md`
  would be a page too, and its `{{ }}` would be run by Jet: this file sits in
  `.claude/` for that reason. Where a file is decides what it is, not its
  front matter.
- Files and directories whose name starts with `_` or `.` are skipped, at any
  depth. That is why `_drafts/`, `_old/`, `_components/` and `_CONTEXT.md` are
  never published. `.jet` files are never pages.
- `passthrough: [assets/]` copies `assets/` as it is (fonts, scripts, icons,
  data), except Sass files, which are compiled (see Sass below). A pattern that
  matches no file is an error.
- Symbolic links are never followed (see the known problem above).

### Front matter and variables

A page starts with an optional YAML block between `---` lines; the opening
`---` must be the very first line. Its keys become template variables:

- **Names become camelCase**: `og-image` → `ogImage`, `extra-css` →
  `extraCss`. Write the YAML key in kebab-case and the camelCase name in
  templates. Keys nested inside a value are not converted, and neither are
  tags.
- Gondola's own keys: `layout`, `title`, `author`, `permalink`, `date`, `tags`,
  `sitemap`, `excludeFromFleet`.
- Reserved names, which cannot be front matter keys: `copy`, `site`, `data`,
  `fleet`, `collections`, `page`, and the names of Jet's functions (`raw`,
  `len`, `map`, `split`, …).
- Values are merged from weakest to strongest: the `default:` section of
  `gondola.yaml`, then the front matter of the layouts (farthest first), then
  the page's own. An empty value falls through to the next weaker one.

Variables every template sees:

| Name | Content |
|---|---|
| front matter keys | the merged values, under their camelCase names |
| `copy` | the page's HTML, in layouts only. It is called `copy` because `content` is reserved in Jet |
| `site` | `site.name`, `site.version`, `site.description`, `site.canonicalUrl` from `gondola.yaml` |
| `page` | `page.url`, `page.canonical` (full URL), `page.source`, `page.meta` |
| `data` | the files in `_data/` (`site-info.json` → `data.siteInfo`) |
| `fleet`, `collections` | every page, and the pages of each tag (`collections["news"]`) |

### Layouts and templates (Jet)

- Templates live in `_components/includes/` and use the **Jet** language
  (https://github.com/CloudyKit/jet), not Liquid or Nunjucks: `{{ include
  "head" }}`, not `{% include head.html %}`.
- `layout: page` in a page's front matter wraps the page in
  `_components/includes/page.jet` (or `page.html`). A layout can have its own
  front matter with `layout: free` to name its parent, so here `page.jet` sits
  inside `free.jet`, which sits inside `base.jet` (the HTML document). The
  default layout of this site is `free` (`default.layout` in `gondola.yaml`).
  A layout's own front matter also gives defaults to its pages:
  `character.jet` sets `image: ""`, so its pages need no `isset`.
- `layout: nil` on a page means **no Jet at all**: the page is written as it
  is (Markdown is still converted), and any `{{ }}` stays literal. On a layout
  template, `nil` or no `layout` key only means "no parent layout".
- A page body is itself run through Jet before it is wrapped, so pages can use
  `{{ include "lamboston" }}` and variables.
- `include "head"` finds `head`, then `head.jet`, then `head.html`. In a page,
  names start at the root of `_components/includes/`; in a template, a name
  without a leading `/` is relative to that template's directory.
- **Jet escapes HTML.** In a layout, always write `{{ copy|raw }}`. Never put
  `|raw` on plain text such as `title`.
- **An undefined variable is an error.** For an optional key, check it first:
  `{{ if isset(ogImage) }}…{{ end }}`, as `head.jet` does. A missing key
  *inside* a map gives an empty value without an error.
- `range` with one variable gives the index: write `{{ range _, item := list
  }}`.
- Jet's own functions work, such as `replace(s, ".html", "", 1)` (used in
  `deck.jet` for links without `.html`). A collection entry has `url`,
  `title`, `date`, `tags` and `meta` (all the page's variables:
  `character.meta.image`).
- `{* … *}` is a Jet comment (used in `head.jet`). A `{{` inside Markdown, even
  in a code block, is evaluated; write `{{ "{{" }}` for a literal one.

### Sass

- Every `.scss` or `.sass` file in the published tree that does not start
  with `_` is an **entry point**, compiled to a `.css` file at the same path:
  `assets/styles/main.scss` → `_site/assets/styles/main.css`. Link the `.css`
  in templates.
- Partials (`_name.scss`) live in `_components/sass/`, which is a load path:
  `@use "variables"` finds `_components/sass/_variables.scss`. Partials are
  never compiled on their own.
- An entry point must not have the same name as a partial it uses, or it
  `@use`s itself: that is why the home stylesheet is `home.scss`, not
  `lamboston.scss`.

### Fenced blocks (Squero)

`fenced-blocks: true` runs Squero (https://github.com/luciaduck/squero) on
**Markdown** pages and on `.md` fragments that pages include, before Markdown
is converted. HTML pages are not touched.

```
::: +note #intro
Some **Markdown**.
:::
```

becomes `<div class="note" id="intro">` around the converted Markdown. Header
tokens: a tag right after the colons (`:::span`, default `div`), `+class`,
`#id`, `?attr[value]`, and `/` to end the header (the rest is a comment). Nest
by giving the outer block more colons. The fence must start at column 1.

`alias.squero` (at the repository root) names headers used often; call one
with a backslash, `:::\nota … :::`. This site defines `\nota` (span.note),
`\indent` (div.indent) and `\centro` (blockquote.centro). Inline tags such as
`span` are collapsed onto one line; block tags such as `div` get blank lines
around them. Either way, a fence written on its own lines becomes its own
paragraph or block, not part of the paragraph before it (see the `\nota` open
point in `_CONTEXT.md`).

### Configuration

`gondola.yaml` is at the root. It writes out Gondola's defaults, except
`site-name`, `canonical-url`, `fenced-blocks: true`, `default.layout: free`
and `passthrough: [assets/, img/]` (`img/` holds the content repository's
pictures; `img/placeholder.svg` keeps the pattern matching without them). Up to
v0.4.1, a directory that is written out must exist even when it is the
default, so `_data/` must exist; it now holds `menu.yaml` and `books.yaml`. A
`version` change updates the `?v=` on asset URLs, so browsers reload them.

### Errors

Gondola's errors point at the file and position and say what to fix, for
example:

```
error: index.html:6: template "lambostone" was not found; looked for lambostone, lambostone.jet and lambostone.html in _components/includes
    6 | {{ include "lambostone" }}
build failed: 1 error
```

Read the message: it is meant to be acted on as written.
