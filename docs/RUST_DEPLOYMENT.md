# Rust Deployment Guide

## platform GitHub Integration Setup

### 1. Add platform Token to GitHub Secrets

Go to your GitHub repository → Settings → Secrets and variables → Actions → New repository secret

**Name:** `platform_TOKEN`
**Value:** `09deae9d-9730-4dcd-8d63-940aff8d3898`

### 2. Configure platform Service

Open your platform service:
https://platform.com/project/49a92e6d-1722-4f0b-8361-64b5b8577e37/service/51666b9a-5337-47c9-a3e8-cbf292d2a47c

Settings:
- **Root Directory:** `/rust`
- **Dockerfile Path:** `Dockerfile.rust`
- **Docker Context:** `.`

### 3. Trigger Deployment

Any push to `main` branch that modifies:
- `rust/**` (any Rust files)
- `Dockerfile.rust`
- `platform.toml`

Will trigger automatic deployment via GitHub Actions.

### Manual Deployment

```bash
# Via platform CLI (after linking)
platform up --service 51666b9a-5337-47c9-a3e8-cbf292d2a47c

# Or trigger via GitHub Actions manually:
# Go to Actions → Deploy to platform → Run workflow
```

### Files Created

| File | Purpose |
|------|---------|
| `platform.toml` | platform deployment config (Docker-based) |
| `.platformignore` | Exclude unnecessary files from upload |
| `.github/workflows/platform-deploy.yml` | GitHub Actions workflow |

### Health Check

After deployment, check:
```
https://[platform-generated-url].platform.app/health/simple
```

Expected response: `{"status":"ok"}`
