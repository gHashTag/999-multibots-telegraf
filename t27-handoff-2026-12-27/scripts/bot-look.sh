echo "== the bot: how it looks to a newcomer (no token is printed)"
B=$(docker ps --format '{{.Names}}' | grep -E '^t27ai-bot' | head -1); echo "container $B, image $(docker inspect -f '{{.Config.Image}}' $B), up since $(docker inspect -f '{{.State.StartedAt}}' $B)"
docker inspect -f '{{range .Config.Env}}{{println .}}{{end}}' $B | cut -d= -f1 | grep -E "BOT|TOKEN|OWNER|CRM|RENDER|AUTO|REFERRAL|SWEEP|PROACT|DATABASE|BUSINESS" | sort | tr '\n' ' '; echo
docker inspect -f '{{range .Config.Env}}{{println .}}{{end}}' $B | grep -E "^BOT_TOKEN[A-Z0-9_]*=" | while IFS='=' read -r n t; do
  ask() { curl -s -m 15 "https://api.telegram.org/bot$t/$1" | python3 -c 'import json,sys; d=json.load(sys.stdin); r=d.get("result"); print(json.dumps(r if d.get("ok") else d.get("description"), ensure_ascii=False)[:900])'; }
  echo "-- $n"; ask getMe
  for m in "getMyName?language_code=ru" "getMyDescription" "getMyDescription?language_code=ru" "getMyShortDescription" "getMyShortDescription?language_code=ru" "getMyCommands" "getMyCommands?language_code=ru" getChatMenuButton; do echo "$m: $(ask "$m")"; done
  curl -s -m 15 "https://api.telegram.org/bot$t/getWebhookInfo" | python3 -c 'import json,sys; r=json.load(sys.stdin).get("result",{}); print("webhook set:", bool(r.get("url")), "pending", r.get("pending_update_count"), "last error", r.get("last_error_message"), r.get("allowed_updates"))'
done
docker logs --since 12h $B 2>&1 | grep -iE "business|sweep|proactive|session|referral" | sed -E 's/[0-9]{8,}/<id>/g; s#[A-Za-z0-9_-]{32,}#<v>#g' | cut -c1-220 | sort | uniq -c | sort -rn | head -30
P=$(docker ps --format '{{.Names}}' | grep -E 'render-db|t27ai.*(db|postgres)' | head -1); echo "db $P"
q() { docker exec -i "$P" sh -c 'psql -U "${POSTGRES_USER:-postgres}" -d "${POSTGRES_DB:-postgres}" -At -F "|"' 2>&1; }
q <<'S'
\echo tables
SELECT table_name FROM information_schema.tables WHERE table_schema='public' AND table_name ~ 'chat|business|crm|propos|autopilot|message|lead|user' ORDER BY 1;
\echo connections
SELECT count(*), count(*) FILTER (WHERE is_enabled) FROM business_connections;
\echo autopilot
SELECT until, sent_today, scope FROM crm_autopilot;
\echo proposals
SELECT count(*), max(created_at) FROM agent_proposals;
\echo users
SELECT count(*), max(created_at), count(*) FILTER (WHERE created_at > now() - interval '7 days') FROM users;
\d crm_message
\d chat_messages
\d business_connections
\d crm_lead
S
