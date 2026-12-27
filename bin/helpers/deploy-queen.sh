#!/bin/bash
# The Queen's data server (deployment/queen-server) on the VPS.
#
#   VPS_SSH_DEST=vps-fornex bash bin/helpers/deploy-queen.sh up      build and start
#   VPS_SSH_DEST=vps-fornex bash bin/helpers/deploy-queen.sh check   ask it, change nothing
#   VPS_SSH_DEST=vps-fornex bash bin/helpers/deploy-queen.sh down    stop, keep the database
#
# It listens on 127.0.0.1:8097 only. The board sees it after the Caddy rule of
# Caddyfile.snippet is added by hand (README.md, step 3).
set -euo pipefail
ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/../.." && pwd)"
DEST="${VPS_SSH_DEST:?name the server: VPS_SSH_DEST=vps-fornex}"
DIR=/root/queen-server

check() {
  ssh "$DEST" bash -s <<'REMOTE'
set -u
bad=0
for i in $(seq 60); do
  curl -sf -m 5 http://127.0.0.1:8097/queen/status >/dev/null && break
  sleep 2
done
for p in status public-board 'public-tasks?limit=5' public-activity; do
  code="$(curl -s -m 15 -o /dev/null -w '%{http_code}' "http://127.0.0.1:8097/queen/$p")"
  echo "/queen/$p $code"
  [ "$code" = 200 ] || bad=1
done
sql() { docker exec queen-db psql -U queen -d queen -Atc "$1"; }
# The first round reads GitHub for a few seconds after the start.
cards=0
for i in $(seq 20); do
  cards="$(sql 'select count(*) from trios.queen_issues')"
  [ "${cards:-0}" -gt 0 ] && break
  sleep 2
done
echo "cards: $cards"
[ "${cards:-0}" -gt 0 ] || bad=1
bees="$(sql 'select count(*) from trios.queen_dispatch')"
echo "bees ever started: $bees"
[ "$bees" = 0 ] || bad=1
exit $bad
REMOTE
}

case "${1:-}" in
  up)
    ssh "$DEST" "mkdir -p $DIR"
    COPYFILE_DISABLE=1 tar --no-xattrs -C "$ROOT/deployment/queen-server" -czf - Dockerfile bees-off.sh first-row.sql \
      | ssh "$DEST" "tar -C $DIR -xzf -"
    ssh "$DEST" DIR="$DIR" bash -s <<'REMOTE'
set -euo pipefail
cd "$DIR"
free_gb="$(df -BG --output=avail / | tail -1 | tr -dc 0-9)"
# Made here once and never printed. github.env is the owner's (README.md).
if [ ! -f secrets.env ]; then
  ( umask 077
    pw="$(openssl rand -hex 24)"
    printf 'POSTGRES_PASSWORD=%s\nDATABASE_URL=postgres://queen:%s@queen-db:5432/queen\nTRIOS_API_TOKEN=%s\n' \
      "$pw" "$pw" "$(openssl rand -hex 32)" > secrets.env )
fi
[ -f github.env ] || ( umask 077; : > github.env )
# A build takes ten minutes and 2 GB, so an image of these same files is reused.
recipe="$(cat Dockerfile bees-off.sh | sha256sum | cut -c1-12)"
if ! docker image inspect "queen-server:$recipe" >/dev/null 2>&1; then
  [ "$free_gb" -ge 6 ] || { echo "only ${free_gb} GB free, 6 needed to build"; exit 1; }
  DOCKER_BUILDKIT=0 nice -n 19 docker build --memory 2g -t "queen-server:$recipe" . > build.log 2>&1 \
    || { tail -30 build.log; exit 1; }
  docker image prune -f --filter label=queen-server=build > /dev/null
fi
docker network inspect queen-net >/dev/null 2>&1 || docker network create queen-net >/dev/null
grep '^POSTGRES_PASSWORD=' secrets.env > db.env; chmod 600 db.env
if ! docker inspect queen-db >/dev/null 2>&1; then
  docker run -d --name queen-db --network queen-net --restart unless-stopped \
    --memory 512m --env-file db.env -e POSTGRES_USER=queen -e POSTGRES_DB=queen \
    -v queen-pgdata:/var/lib/postgresql/data \
    -v "$DIR/first-row.sql:/docker-entrypoint-initdb.d/first-row.sql:ro" \
    postgres:16-alpine > /dev/null
fi
docker start queen-db > /dev/null
# Over TCP: while the first row is being written Postgres listens on its socket only.
for i in $(seq 60); do
  docker exec queen-db pg_isready -q -h 127.0.0.1 -U queen -d queen && break
  sleep 1
done
docker rm -f queen-server >/dev/null 2>&1 || true
grep -v '^POSTGRES_PASSWORD=' secrets.env > app.env; chmod 600 app.env
# The server keeps its login file in ../../trios beside the folder it runs in,
# so that folder sits two levels down, inside the part it may write to.
docker run -d --name queen-server --network queen-net --restart unless-stopped \
  --memory 1g --cpus 1 --cap-drop ALL --security-opt no-new-privileges \
  --env-file app.env --env-file github.env \
  -e TRIOS_GITHUB_REPO=gHashTag/t27 -e TRIOS_QUEEN_TICK_SECONDS=1800 \
  -e TRIOS_QUEEN_REVIEWER=off -e BROWSEROS_EXECUTION_DIR=/data/app/server/exec \
  -p 127.0.0.1:8097:8080 "queen-server:$recipe" > /dev/null
REMOTE
    check
    ;;
  check) check ;;
  down)
    ssh "$DEST" 'docker rm -f queen-server queen-db >/dev/null 2>&1; echo "stopped; the database stays in the volume queen-pgdata"'
    ;;
  *) sed -n '2,10p' "${BASH_SOURCE[0]}"; exit 2 ;;
esac
