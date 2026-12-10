# lamboston: state of the site

Personal site "Il mondo di lamboston" (Italian, `lang="it"`), built with Gondola, published at
https://www.lamboston.com/. Mascot: a Sumatran tiger cub
(`assets/icons/tigrottone.png`, 500×500). Tagline: "...nel fiero sguardo della
tigre!". Footer credits Germano Capurri.

Site text is Italian; code comments are English.

How to work here and the Gondola rules you need: `.claude/CLAUDE.md`.

State on 2026-12-09: the site was developed inside the Gondola repository as a
side project and moved here on the branch `lamboston-gondola`. `gondola ride`
builds it with Gondola v0.4.1 (v0.4.0 is too old: see `gondola.yaml` below).
The templates are ported to Jet and the asset references are fixed. **Colors
and layout design are still open and belong to Lucia.** The palette is not
chosen yet (see below), and `_drafts/` shows the intended result.

Files this move replaced, from an older version of the site: `index.html`
(Liquid-style `{%- include -%}`, which Gondola cannot read), `assets/styles/main.scss`,
`assets/styles/note.scss` (same rules, Italian comments, CRLF), and
`assets/scripts/note.js` (fetched `note.json` from the wrong path). The
SANDOLO demo `assets/styles/style.scss` was removed: nothing linked it, and
`_old/style.scss` is the same file with English comments.

## Layout

- `gondola.yaml` — Gondola's defaults written out, except: site name,
  canonical URL, `fenced-blocks: true` (Squero, uses `alias.squero`),
  `default.layout: free`, and `passthrough: [assets/]`. The Sass files in
  `assets/styles/` are compiled, not copied: since Gondola v0.4.1, Sass files
  are never passed through while `sass` is on. Up to v0.4.0, a passthrough
  match won over Sass and copied the `.scss` raw, so no CSS was written.
- `_data/` — holds only `.gitkeep`, because git does not keep empty
  directories. It must exist only because `gondola.yaml` writes the default
  `data: _data` out, which makes it required. That is a Gondola bug; the fix
  is decided and will come in a release after v0.4.1 (a missing default
  directory will be skipped even when it is written out). Delete `_data/`
  once that release is in use.
- `.gitignore` — also ignores `_site/` and `_site.temp/` (build output).
- `index.html` — home: includes `lamboston.jet`, adds `home.css` via `extra-css`.
- `alias.squero` — `\nota` (span.note), `\indent` (div.indent),
  `\centro` (blockquote.centro).
- `_components/includes/` (templates):
  - `free.jet` — the main layout: full HTML document, includes `head` and
    `footer`.
  - `head.jet` — title (`Title | site name`), description, canonical, Open
    Graph tags, `main.css`, `note.css`, `note.js`. Optional front matter keys:
    `description`, `og-image`, `extra-css`. The old site's PWA bits (manifest,
    service worker, icons) are kept in a Jet comment, because those files do
    not exist yet.
  - `footer.jet` — minimal footer.
  - `page.jet`, `book.jet` — identical: an `<article>` with an `<h1>`, inside
    `free`.
  - `lamboston.jet` — home body: hero (eyebrow, name, tagline, animated
    avatar blob), nav links (placeholders `#`), post row with an empty aside
    meant for a post list script.
- `_components/sass/` (partials):
  - `_variables.scss`, `_theme.scss` — from another site, a **pattern only**
    for light/dark themes (hex palette → mixins `theme-light`/`theme-dark` →
    CSS custom properties → Sass vars). Its colors are placeholders, not to be
    kept. `$tiger-display` is bridged to `--tiger-display`, which nothing
    defines yet.
  - `_base.scss`, `_components.scss`, `_animation.scss`, `_print.scss` —
    from another site, "might not be immediately compatible".
  - `_fonts.scss` — Nunito 800, Nunito Sans, FingerPaint.
  - `_lamboston.scss` — home hero and post row.
- `assets/styles/` (Sass entry points → `/assets/styles/*.css`): `main.scss`
  (theme, fonts, base, components, print), `home.scss` (`_lamboston`), and
  `note.scss`. It is named `home` because an entry point called `lamboston`
  would `@use` itself.
- `assets/scripts/note.js` + `assets/data/note.json` + `note.scss` — paragraph
  notes: each `span.note` in a `<p>` is hidden and collected into a native
  popover, opened by a button at the end of the paragraph.
- `_drafts/` — design references: `lamboston.html` (home mockup: skip link,
  collapsing header with hero and toggle nav, post + aside, footer),
  `tiger.html` (reading page with an auto-hiding bottom toolbar), and
  `blocks.jet` (Jet `block`s taken from the mockups). Both mockups carry the
  rough lamboston palette in `:root`, "NOT final".
- `_old/` — superseded SANDOLO demo files (`base.jet`, `style.scss`), kept
  only for reference. `style.scss` is the only file with rules for `.indent`.

## Open points

- Content and engine (decided 2026-12-09): the pages live in the private
  repository `lamboston/nelfierosguardodellatigre`, in its `c/` directory
  (directories of Markdown files). The deployment copies them into the project
  root, which stays the content directory (`content: .`). The home page,
  templates, styles and assets stay here. See "Deployment" in
  `.claude/CLAUDE.md`.
- Deployment (set up and working since 2026-12-10): the content repository
  relays `c/` to the branch `content` of the private `luciaduck/tigersend` (its
  owner does not use GitHub, and Lucia can add only secrets there, not deploy
  keys), then starts `.github/workflows/deploy.yaml`, which builds here and
  publishes `_site/` on tigersend's `main`. The copyrighted content never
  enters this repository.
  - The token in `LAMB_DISPATCH_TOKEN` expires on **2027-12-10**. Renew it
    (this repository only, "Actions: Read and write") and update the secret in
    the content repository, or new content stops being published.
  - A content page naming a `layout` that does not exist in
    `_components/includes/` fails the whole build.
- Cloudflare Pages, still to connect: project on `tigersend`, production branch
  `main`, no build command, output directory `/`. Turn off preview deployments
  for other branches (None, or exclude `content`), otherwise the raw stories of
  the branch `content` would be published at a preview address.
- Local builds with the real content: postponed (decided 2026-12-09). The
  copy script can be reused, but the copied directories would then sit
  untracked in the checkout.
- `local-content-lamb` makes `gondola ride` fail in Lucia's checkout, because
  Gondola refuses symbolic links in the content tree. `.claude/CLAUDE.md` says
  how to build meanwhile. It goes away with the local builds above.
- `README` describes the repository as public; it is private for now.
- Before making the repository public (not before the site looks right): stop
  tracking `.claude/` and `_CONTEXT.md` (this file, so this note goes with it).
  Back both up outside the repository first, because switching branches or
  pulling the removal can delete the local copies. Add `/.claude/` and
  `/_CONTEXT.md` to `.gitignore`, run `git rm -r --cached .claude _CONTEXT.md`,
  then commit and merge into `main`. Past versions stay in the git history,
  which is accepted.
- Palette: the real lamboston colors replace the placeholder hex values in
  `_variables.scss`, including `--tiger-display`.
- `_lamboston.scss` has `rgba($green-light, 0.2)`, which compiles to invalid
  CSS (`rgba(var(--green-light), 0.2)`); `_variables.scss` says to use
  `color-mix()`.
- Missing files: `nunito-v32-latin-800*.woff2` in `assets/fonts/`; no styles
  for `.indent`, `.centro` or the minimal footer (the old site loaded a
  `minimal-footer.css`); no favicon.
- `\nota` as a Squero fence becomes its own `<p><span class="note">…</span></p>`
  block, so `note.js` attaches its button to that new paragraph, not to the
  paragraph before it. The note probably has to be written inline as
  `<span class="note">` instead.
- Copyright years: **1970-2026 is the correct one** (`_drafts/blocks.jet`).
  Still to align: `footer.jet` (2026) and `_print.scss` (1978-2026).
  `blocks.jet:64` writes `®` (registered sign) instead of `©`.
- Small cleanups: `head.jet:5` gives `[lamboston.css]` as the `extra-css`
  example, but the file is `home.css`; `_lamboston.scss` defines `.post-row`
  twice and has an `.index-right` rule that nothing uses.
- Turn the mockups into templates and partials once the colors are decided.
