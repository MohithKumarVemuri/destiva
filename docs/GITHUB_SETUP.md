# GitHub Repository & Version Control Setup (`destiva`)

This guide documents the Git workflow and private GitHub setup for **DESTIVA** starting from the Sprint 4 checkpoint.

## 1. Repository Policy

- **Repository name:** `destiva`
- **Visibility:** **Private**
- **Preserved history:** Existing local commits (`d5b1465` and the Sprint 4 checkpoint) are preserved intact. Never rewrite or force-push shared history (`--force` / `--force-with-lease` on protected branches is prohibited).
- **Secrets policy:** Never commit `.env`, `.env.local`, database credentials, `SESSION_SECRET` values, `/data/`, `/uploads/`, or `/backups/`. Only `.env.example` (with placeholder values) is tracked.

## 2. Pre-Push Checklist

Before adding a remote or pushing:

```powershell
# Confirm working tree is clean and only intended files are committed
git status

# Confirm excluded directories are ignored
git status --ignored -s

# Verify tests, types, lint, and Drizzle journal consistency
npm run db:check
npm test
npm run typecheck
npm run lint
```

## 3. Connect Private GitHub Remote (After Explicit Approval)

Create a **private** empty repository named `destiva` in GitHub (do **not** initialize with a README, `.gitignore`, or license since this repository already has commit history).

### Option A — GitHub CLI (`gh`)

```powershell
gh repo create destiva --private --source=. --remote=origin
```

### Option B — Manual Remote Setup

```powershell
git remote add origin https://github.com/<your-username-or-org>/destiva.git
git remote -v
```

### Push Branch Without Force

Current local branch is `master`. Push cleanly with upstream tracking:

```powershell
git push -u origin master
```

*(Optional later step if you prefer `main` as the default branch: create a `main` branch from `master` with `git branch -M main`, push `git push -u origin main`, update the default branch in GitHub Settings, and only then delete the old remote branch if desired — never force-push.)*

## 4. Recommended GitHub Settings

1. **Branch protection** on the default branch:
   - Require pull request reviews before merging.
   - Require status checks (`npm run typecheck`, `npm run lint`, `npm test`, `npm run build`) once GitHub Actions CI is enabled.
   - Block force pushes and branch deletions.
2. **Secret scanning & Push protection:** Enable GitHub Secret Scanning and Push Protection in **Repository Settings -> Code security & analysis**.
