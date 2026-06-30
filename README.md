# Three small Vercel apps

Three tiny full-stack toys, each with one static `index.html` page and one
serverless function under `api/`. No database, no auth, no build step —
free on Vercel's hobby tier forever.

```
vercel-projects/
├── site-health-card/      # paste a URL → SSL/headers/speed report card
├── dep-vuln-check/        # paste npm packages → known vulnerabilities (OSV.dev)
└── github-repo-health/    # paste a GitHub repo → maintenance health snapshot
```

## How each one works

Every project is two files:
- `index.html` — plain HTML/JS, no framework. Calls `fetch('/api/check?...')`.
- `api/check.js` — a Node function. Vercel automatically turns any file in
  `api/` into a live endpoint at `/api/<filename>` — no server to manage,
  no port to pick, no PM2 entry needed. This is the actual new concept here,
  versus your Termux apps.

## Deploying (first time, step by step)

1. **Create a Vercel account** at vercel.com — "Continue with GitHub" is
   easiest since you already use GitHub for Pages.
2. **Push this folder to a GitHub repo.** You can use one new repo for all
   three (a "monorepo") — that's what the folder structure above is set up for.
   ```bash
   cd vercel-projects
   git init
   git add .
   git commit -m "three small vercel apps"
   git remote add origin <your-new-repo-url>
   git push -u origin main
   ```
3. **In the Vercel dashboard:** "Add New… → Project" → import that repo.
   Vercel will ask for a **Root Directory** — this is the key step for a
   monorepo. Pick `site-health-card` for your first project.
4. Leave the build settings on their defaults (no framework detected = none
   needed, it's all static + `/api`). Click **Deploy**.
5. You'll get a live URL like `site-health-card.vercel.app` within ~30 seconds.
6. **Repeat steps 3–5 two more times** — once per remaining folder — each as
   its own Vercel project pointed at a different Root Directory in the same repo.

After this, every `git push` to `main` auto-redeploys all three independently
(Vercel only rebuilds a project if its own Root Directory changed).

## Notes

- **`github-repo-health`** works without any setup, but is capped at 60
  requests/hour per visitor IP by GitHub's anonymous rate limit. If you want
  headroom, add a `GITHUB_TOKEN` environment variable in that project's
  Vercel settings (Settings → Environment Variables) using a GitHub
  [personal access token](https://github.com/settings/tokens) with no scopes
  selected (public read access only needs none).
- **`dep-vuln-check`** only checks the npm ecosystem and caps input at 40
  packages per request, to stay well inside OSV.dev's free, keyless usage.
- **`site-health-card`**'s SSL check only runs for `https://` targets.
- None of the three write to any storage — every request is computed fresh,
  so there's nothing to back up and nothing that can leak data between users.
