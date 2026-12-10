# Deployment setup: what to do, in order

Written 2026-12-09. Delete this file when every step is done.

## How it works

```
nelfierosguardodellatigre (writer's repo, main)
  │  send-content.yaml: copies c/ ……………………→ tigersend, branch "content"
  │  then starts the build in lamb-engine
  ▼
lamb-engine (this repo, main)
  │  deploy.yaml: takes c/ from tigersend "content", builds with Gondola,
  │  pushes only _site/ ………………………………………→ tigersend, branch "main"
  ▼
Cloudflare Pages (later) serves tigersend "main"
```

- The build runs here, in lamb-engine. The writer's repo only relays the content.
- The content is never committed to lamb-engine. It lives in the writer's repo
  and in the private tigersend.
- The owner of the writer's repo does nothing: everything below uses secrets
  (which Lucia can add there) and keys on Lucia's own repositories.

What you will create: **1 repository, 1 key, 1 token, 3 secrets.**

| Secret | Where | Value |
|---|---|---|
| `TIGERSEND_DEPLOY_KEY` | lamb-engine | the private key |
| `TIGERSEND_DEPLOY_KEY` | nelfierosguardodellatigre | the same private key |
| `LAMB_DISPATCH_TOKEN` | nelfierosguardodellatigre | the token |

To add a secret: the repository → **Settings → Secrets and variables →
Actions → New repository secret** → Name, Secret → **Add secret**.

## 1. Create tigersend

github.com → **+** → **New repository**:

- Name: `tigersend`
- **Private**
- **Tick "Add a README file".** This creates the branch `main` now, so it stays
  the default branch. Otherwise the first branch pushed (`content`) would
  become the default.
- **Create repository**

## 2. The key (one key, used by both workflows)

In the WSL terminal:

```sh
ssh-keygen -t ed25519 -N "" -C "tigersend deploy" -f ~/tigersend-key
```

1. `cat ~/tigersend-key.pub` → copy the line.
   **tigersend → Settings → Deploy keys → Add deploy key**:
   Title `lamb deploy`, paste in Key, **tick "Allow write access"** → Add key.
2. `cat ~/tigersend-key` → copy everything, including the
   `-----BEGIN…` and `-----END…` lines.
   Add it as the secret `TIGERSEND_DEPLOY_KEY` in **lamb-engine**.
3. Add the same text as the secret `TIGERSEND_DEPLOY_KEY` in
   **nelfierosguardodellatigre**.
4. Delete the files:

   ```sh
   rm ~/tigersend-key ~/tigersend-key.pub
   ```

## 3. The token (lets the writer's repo start the build)

github.com → your avatar → **Settings → Developer settings → Personal access
tokens → Fine-grained tokens → Generate new token**:

- Token name: `lamb dispatch`
- Expiration: up to you (write the date down: the token must be renewed then,
  and the secret updated)
- Resource owner: `luciaduck`
- Repository access: **Only select repositories** → `lamb-engine`
- Permissions → Repository permissions → **Actions: Read and write**
  (not Contents: the token must not be able to read or change the code)
- **Generate token** → copy it (it is shown only once)

Add it as the secret `LAMB_DISPATCH_TOKEN` in **nelfierosguardodellatigre**.

## 4. The relay in the writer's repo

1. In **nelfierosguardodellatigre**: **Add file → Create new file**.
2. File name: `.github/workflows/send-content.yaml`
3. Paste the whole content of this repo's
   `.github/content-repo/send-content.yaml`.
4. **Commit changes** (to `main`).
5. **Actions** tab → **Send the content to the site** → **Run workflow** →
   Run. (Adding the file does not start it, because it starts only when `c/`
   changes.)

Check: **tigersend** has a branch `content` holding `c/`.

The last step of the run, **Ask lamb-engine to build the site**, may fail with
"Not Found" until step 5 is done, because `deploy.yaml` is not on lamb-engine's
`main` yet. That is expected; the other steps must be green.

If the writer's repo has no **Actions** tab, Actions is off for that account:
stop and ask Claude.

## 5. Merge this branch

```sh
cd ~/lindos/web/lamb
git status
git add -A
git commit -m "Deploy to tigersend through its content branch"
git push
```

On github.com, **lamb-engine → Pull requests → New pull request**: base `main`,
compare `lamboston-gondola` → **Create** → **Merge**.

The merge starts **Actions → Build and deploy** in lamb-engine.
Check: the run is green, and **tigersend** branch `main` holds `index.html`,
`assets/` and the story folders (the README is gone: every build replaces the
branch).

## 6. Test the whole chain

Change a word in one story in the writer's repo (under `c/`) and commit.
Within a few minutes: **Send the content to the site** runs in the writer's
repo, then **Build and deploy** runs in lamb-engine, and the change is in
tigersend `main`.

After a change to lamb-engine itself, nothing else is needed: pushing to
`main` builds again.

## 7. Clean up tonight's leftovers

Delete whatever exists from earlier attempts:

- key files: `rm -f ~/content-key* ~/site-key* ~/key-a* ~/key-b*`
- secrets with other names: `CONTENT_REPO_DEPLOY_KEY`, `SITE_REPO_DEPLOY_KEY`,
  `ENGINE_REPO_DEPLOY_KEY` (in lamb-engine or in the writer's repo)
- deploy keys other than `lamb deploy` (on tigersend or lamb-engine)

## Later: Cloudflare Pages

Connect it to **tigersend**, production branch **`main`**, no build command,
output directory `/`.

**Turn off preview deployments for other branches** (Settings → Builds &
deployments → Preview deployments: None, or exclude `content`). Otherwise
Cloudflare would publish the branch `content`, the raw stories, at a preview
address.

## If something fails

Open the red run, copy its log, and paste it to Claude.
