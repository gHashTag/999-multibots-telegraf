# Rust Deployment Guide

## external-hosting GitHub Integration Setup

### 1. Add external-hosting Token to GitHub Secrets

Go to your GitHub repository → Settings → Secrets and variables → Actions → New repository secret

**Name:** `external-hosting_TOKEN`
**Value:** `09deae9d-9730-4dcd-8d63-940aff8d3898`

### 2. Configure external-hosting Service

Open your external-hosting service:
https://external-hosting.com/project/49a92e6d-1722-4f0b-8361-64b5b8577e37/service/51666b9a-5337-47c9-a3e8-cbf292d2a47c

Settings:
- **Root Directory:** `/rust`
- **Dockerfile Path:** `Dockerfile.rust`
- **Docker Context:** `.`

### 3. Trigger Deployment

Any push to `main` branch that modifies:
- `rust/**` (any Rust files)
- `Dockerfile.rust`
- `external-hosting.toml`

Will trigger automatic deployment via GitHub Actions.

### Manual Deployment

```bash
# Via external-hosting CLI (after linking)
external-hosting up --service 51666b9a-5337-47c9-a3e8-cbf292d2a47c

# Or trigger via GitHub Actions manually:
# Go to Actions → Deploy to external-hosting → Run workflow
```

### Files Created

| File | Purpose |
|------|---------|
| `external-hosting.toml` | external-hosting deployment config (Docker-based) |
| `.external-hostingignore` | Exclude unnecessary files from upload |
| `.github/workflows/external-hosting-deploy.yml` | GitHub Actions workflow |

### Health Check

After deployment, check:
```
https://[external-hosting-generated-url]/health/simple
```

Expected response: `{"status":"ok"}`
