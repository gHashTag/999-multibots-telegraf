#!/bin/bash
# The owner gives his keys here: a window of macOS with dots instead of letters, then ssh to his own server.
# Nothing is printed, written on this Mac or put into a command line. Only "accepted" and "refused" are shown.
export LANG=en_US.UTF-8
say() { osascript -e "tell me to activate" -e "display dialog \"$1\" with title \"T27: ключи\" buttons {\"Отмена\", \"$2\"} default button \"$2\" cancel button \"Отмена\"" 2>&1; }
# Lines "NAME=value" or "Name: value"; a bare nvapi- key names itself. Prints NAME=value into the pipe only.
read_keys() { pbpaste | perl -ne '
  s/^\s*(export\s+)?//; s/\s+$//; next if /^#/ || $_ eq "";
  my ($n,$v);
  if (/^["\x27]?([A-Za-z][\w .-]{1,60}?)["\x27]?\s*(?:=|:|\s-\s)\s*["\x27]?([^\s"\x27,;]{12,})/ && $2 !~ m{^//}) { ($n,$v)=($1,$2) }
  elsif (/\b(nvapi-[\w-]{20,})/) { ($n,$v)=("NVIDIA_API_KEY",$1) }
  else { $bad++; next }
  $n=uc $n; $n =~ s/[ .-]+/_/g;
  $n="NVIDIA_API_KEY" if $v =~ /^nvapi-/ || $n =~ /^(NVIDIA|NIM)(_KEY|_API|_NIM)?$/;
  $n="REAL_LM_API_KEY" if $n =~ /^REAL_?LM(_API)?(_KEY)?$/;
  $n="GLM_API_KEY" if $n =~ /^(GLM|ZAI|Z_AI)(_API)?(_KEY)?$/;
  print "$n=$v\n"; END { print STDERR "lines not understood: $bad\n" if $bad }'; }
for d in givel-vps vps-fornex; do ssh -o BatchMode=yes -o ConnectTimeout=15 "$d" true 2>/dev/null && { S="$d"; break; }; done
[ -n "${S:-}" ] || { echo "NOT DONE: no way to the server"; exit 1; }
REMOTE='set -uo pipefail; umask 077; K=/opt/t27-keys; mkdir -p $K; touch $K/.env
while IFS= read -r line; do
  n="${line%%=*}"; [[ "$n" =~ ^[A-Z][A-Z0-9_]{2,60}$ ]] || continue
  { grep -v "^$n=" $K/.env; printf "%s\n" "$line"; } > $K/.new; mv $K/.new $K/.env; echo "$n: accepted"
  case "$n" in NVIDIA_API_KEY|REAL_LM_API_KEY|GLM_API_KEY)
    { grep -v "^$n=" /opt/t27-agent/.env; printf "%s\n" "$line"; } > /opt/t27-agent/.new; mv /opt/t27-agent/.new /opt/t27-agent/.env
    case "$n" in
      NVIDIA*) u=https://integrate.api.nvidia.com/v1/chat/completions; m=nvidia/nemotron-3.5-super-vl-120b-a12b;;
      REAL*) u=https://reallm.reactotron.ru/v1/chat/completions; m=swift15-xxs;;
      *) u=https://api.z.ai/api/coding/paas/v4/chat/completions; m=glm-4.7-flash;; esac
    c=$(printf "header = \"Authorization: Bearer %s\"\n" "${line#*=}" | curl -s -m 60 -o /dev/null -w "%{http_code}" -K - -H "Content-Type: application/json" -d "{\"model\":\"$m\",\"max_tokens\":4,\"messages\":[{\"role\":\"user\",\"content\":\"hi\"}]}" $u)
    echo "$n: the provider answered $c";; esac
done
chmod 700 $K; chmod 600 $K/.env /opt/t27-agent/.env; systemctl restart t27-agent; sleep 2; echo "agent: $(systemctl is-active t27-agent)"'
out="$(say "Скопируй все ключи сразу, по одному в строке, например:\nNVIDIA_API_KEY=...\nREAL_LM_API_KEY=...\n\nПотом нажми «Отправить». Я возьму их из буфера, отправлю на твой сервер и очищу буфер." "Отправить")"
case "$out" in *Отправить*) :;; *) echo "NOT SENT: ${out:0:160}" | tee "$HOME/Downloads/t27-release-11/keys.log"; exit 1;; esac
{ read_keys; printf '' | pbcopy
} | ssh "$S" "bash -c $(printf %q "$REMOTE")" 2>&1 | tee "$HOME/Downloads/t27-release-11/keys.log"
echo "KEYS DONE"
