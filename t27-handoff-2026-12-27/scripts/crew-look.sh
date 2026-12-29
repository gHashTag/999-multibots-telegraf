echo "== where hermes and dsh live (names and rights only)"
export PATH=/root/.local/bin:/usr/local/bin:/usr/bin:/bin
for c in hermes dsh node; do p=$(command -v $c); echo "$c: $p -> $(readlink -f "$p")"; head -c 200 "$(readlink -f "$p")" | head -3 | tr -d '\0' | cut -c1-160; done
ls -ld /root /root/.local /root/.local/share /root/.local/bin /root/.hermes /root/.dsh /root/.config 2>/dev/null
ls -la /root/.hermes | head -40; ls -la /root/.hermes/profiles 2>/dev/null; ls -la /root/.hermes/profiles/t27coder 2>/dev/null | head -40
du -sh /root/.hermes /root/.hermes/profiles/t27coder /root/.dsh 2>/dev/null
sed -E 's/((key|token|secret|password)[^:=]*[:=]).*/\1 <hidden>/I' /root/.hermes/profiles/t27coder/config.yaml 2>/dev/null | head -60
[ -f /root/.hermes/profiles/t27coder/.env ] && sed 's/=.*/=<hidden>/' /root/.hermes/profiles/t27coder/.env
ls -la /root/.dsh 2>/dev/null | head; ls -la /root/t27-crew /root/t27-crew/work 2>/dev/null | head -20
systemd --version | head -1; ls -d /root/*/ | head -40; docker system df
