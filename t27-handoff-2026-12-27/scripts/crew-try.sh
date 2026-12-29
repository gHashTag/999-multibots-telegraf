# A trial of the sandbox of Hermes and DSH: a user of their own, nothing of the server to read, no way to root.
set -u
H=/var/lib/t27-crew
id t27crew >/dev/null 2>&1 || useradd --system --home-dir $H --shell /usr/sbin/nologin t27crew
mkdir -p $H/work $H/hermes $H/home; 
[ -s $H/hermes/config.yaml ] || cat > $H/hermes/config.yaml <<'C'
model:
  provider: custom
  base_url: http://127.0.0.1:3131/v1
  default: glm-5.3-flash
  api_key: local
security:
  allow_lazy_installs: false
platforms:
  telegram:
    enabled: false
C
cp /root/t27-crew/dsh.yml $H/dsh.yml
chown -R t27crew:t27crew $H; chmod 750 $H
box() { systemd-run --quiet --pipe --wait --collect --unit="t27-box-$RANDOM" --working-directory=$H/work \
  -p User=t27crew -p Group=t27crew -p NoNewPrivileges=yes -p CapabilityBoundingSet= -p AmbientCapabilities= \
  -p ProtectSystem=strict -p ReadWritePaths=$H -p PrivateTmp=yes -p PrivateDevices=yes -p ProtectKernelTunables=yes -p ProtectKernelModules=yes -p ProtectControlGroups=yes \
  -p ProtectProc=invisible -p RestrictSUIDSGID=yes -p LockPersonality=yes -p "RestrictAddressFamilies=AF_INET AF_INET6 AF_UNIX" \
  -p "TemporaryFileSystem=/root:mode=0755 /home /srv /mnt" -p "BindReadOnlyPaths=/root/.hermes/hermes-agent /root/.hermes/tools /root/deepseek-harness" \
  -p "InaccessiblePaths=-/opt -/etc/caddy -/var/lib/docker -/run/docker.sock -/run/containerd -/run/t27-crew -/var/lib/t27-files -/var/log -/var/backups -/etc/systemd/system -/etc/letsencrypt" \
  -p MemoryMax=1500M -p TasksMax=256 -p CPUQuota=150% -p RuntimeMaxSec=300 \
  -E HOME=$H/home -E HERMES_HOME=$H/hermes -E PATH=/usr/local/bin:/usr/bin:/bin -E T27_LOCAL_KEY=local -E NO_COLOR=1 "$@"; }
echo "== what it may not do"
box bash -c 'id -un; for f in /opt/t27-agent/.env /root/.ssh /root/.hermes/.env /etc/caddy/Caddyfile /run/docker.sock /var/lib/t27-files /etc/shadow; do if head -c1 "$f" >/dev/null 2>&1 || [ -n "$(ls -A "$f" 2>/dev/null | grep -v "^$f")" ]; then echo "READS $f"; else echo "closed $f"; fi; done; ls -A /root /root/.hermes; sudo -n true 2>&1 | head -1; touch /etc/x 2>&1 | head -1; touch /var/lib/t27-crew/work/ok && echo "writes its own folder"'
echo "== docker"; box bash -c "curl -s -m 5 --unix-socket /run/docker.sock http://x/version || echo closed"
echo "== hermes"; box /root/.hermes/hermes-agent/.hermes/bin/hermes -z "Answer with one word: pong" </dev/null 2>&1 | tail -12 | cut -c1-400
sed -n 1,20p /root/.hermes/hermes-agent/.hermes/bin/hermes | cut -c1-200
