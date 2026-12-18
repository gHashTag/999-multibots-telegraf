---
name: remote-access
description: Verified SSH access from Gaia-MacBook-Air to w3070 (win11-3070 FPGA build host, WSL2) and fornex / symbiotic-team2 (VPS) — aliases, keys, verification commands, storage paths, and safety rules. Load when the owner says "w3070", "w3020", "fornex", "symbiotic-team2", "доступ", "зайди на w3070", "загрузи на w3070", "сервер", or before any remote ssh/scp/rsync work.
---

# Remote access (verified 2026-12-18, from Gaia-MacBook-Air)

## Hosts

| Alias                        | Address                                                       | User              | Key                                 | Notes                                                                                                                                                                                               |
| ---------------------------- | ------------------------------------------------------------- | ----------------- | ----------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `w3070`                      | `pangolin.reactotron.ru:22022`                                | `t27ssh`          | `~/.ssh/id_ed25519_t27`             | hostname `win11-3070` (WSL2 Debian 12); FPGA/AX7203 build host; 710 GB free; `~/.local/bin/hermes` + node/npx; repos mirror `~/repos/gHashTag/`; MCP config `~/.hermes/config.yaml` (`mcp_servers`) |
| `fornex` = `symbiotic-team2` | `symbiotic-team2.symbioticeda.com:22`                         | `dmitrii_vasilev` | `~/.ssh/id_ed25519_symbiotic_team2` | hostname `symbiotic-team2.symbioticeda.com`; 284 GB free; `git` + `python3` only (no node/gh); repos mirror `~/repos/gHashTag/`; t27-mesh bare repo `~/t27-mesh.git`                                |
| Mac (`gaia-macbook-air`)     | tailnet `100.64.130.57`; `gaia-macbook-air.tail2c3a29.ts.net` | `playom`          | —                                   | `/Users/playom`; `gh` signed in as `gHashTag`; DSH `127.0.0.1:3080`                                                                                                                                 |

All entries live in `~/.ssh/config` (mode 600):

```
Host w3070
    HostName pangolin.reactotron.ru
    Port 22022
    User t27ssh
    IdentityFile ~/.ssh/id_ed25519_t27
    IdentitiesOnly yes
    ServerAliveInterval 30
    ServerAliveCountMax 3

Host symbiotic-team2 fornex
    HostName symbiotic-team2.symbioticeda.com
    User dmitrii_vasilev
    IdentityFile ~/.ssh/id_ed25519_symbiotic_team2
    IdentitiesOnly yes
    StrictHostKeyChecking accept-new
    ServerAliveInterval 30
```

## Verify before trusting a stale report

```sh
ssh -o BatchMode=yes -o ConnectTimeout=8 w3070 'hostname; whoami'
# expected: win11-3070 / t27ssh
ssh -o BatchMode=yes -o ConnectTimeout=8 fornex 'hostname; whoami'
# expected: symbiotic-team2.symbioticeda.com / dmitrii_vasilev
```

## Traps

- **`w3020` is not a verified host.** DNS `*.reactotron.ru` is a wildcard to `195.191.174.197`; `w3020.reactotron.ru` resolving means nothing. When the owner writes "w3020", treat it as the `w3070` work host and say so in one line; do not guess ports or usernames.
- **Port 22023 on `195.191.174.197` / `pangolin.reactotron.ru` is a different SSH server** (OpenSSH_10.0p2 Debian 13, different host key). The owner's keys are not authorized there — it is not w3070. Do not probe usernames or keys in a loop (fail2ban risk).
- Public-key auth only. Never brute-force users or keys; never print, paste, or commit private keys, tokens, or passwords.
- Keys: `~/.ssh/id_ed25519_t27` works on `w3070`; `~/.ssh/id_ed25519_symbiotic_team2` works on `fornex` (the `id_ed25519_t27` key is rejected on Fornex). Do not swap them.
- Hermes onboarding key pair created 2026-12-18 (`t27-agent-onboarding-20261218`) is a separate credential living on the Hermes host, not on this Mac. Existing Mac keys above stay valid.

## Revoking an authorized key (only with owner's request)

On the host, remove the comment line from `~/.ssh/authorized_keys`:

```sh
sed -i '/<key-comment>/d' ~/.ssh/authorized_keys
```
