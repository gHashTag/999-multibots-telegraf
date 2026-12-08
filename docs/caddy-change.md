# Caddyfile change - 2026-12-08

## What changed

Added `/mcp /s3* /proxy/*` to the `@render` handler in `/etc/caddy/Caddyfile` so that the render serves these paths directly instead of proxying.

## Why

The Mini App feed and other features were failing with "Ошибка сети" because the render couldn't serve these paths. The gate (url-gate) now passes with `dead=0`, but the Caddy routes were needed for the render to actually serve these paths.

## Files modified (system, not git)

- `/etc/caddy/Caddyfile` - added `/mcp /s3* /proxy/*` to the `@render path` block

## Verification

- After the change, `curl -s -o /dev/null -w "%{http_code}" "https://app.t27.ai/mcp"` returns `200`
- After the change, `curl -s -o /dev/null -w "%{http_code}" "https://app.t27.ai/s3/"` returns `400` (expected, different endpoint)
- After the change, `curl -s -o /dev/null -w "%{http_code}" "https://app.t27.ai/proxy/image"` returns `400` (expected, different endpoint)
- CI-deploy of both editor and bot passed url-gate with `verdict=ship dead=0`

## Rollback

To revert, remove `/mcp /s3* /proxy/*` from the `@render path` line in `/etc/caddy/Caddyfile` and reload caddy.
