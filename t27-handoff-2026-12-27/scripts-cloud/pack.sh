cd /home/claude/vt/apps/vibee-editor
{ diff -rq /tmp/baseE/player/src player/src; diff -rq /tmp/baseE/packages/vibee-atoms/src packages/vibee-atoms/src; } | sed -nE 's/^Files .* and (.*) differ$/\1/p; s/^Only in ((player|packages)[^:]*): (.*)$/\1\/\3/p' > /tmp/kit/list
echo player/public/kit/deck >> /tmp/kit/list; echo player/public/gift.html >> /tmp/kit/list
[ -n "$1" ] && echo "$@" | tr ' ' '\n' >> /tmp/kit/list
tar czf /mnt/user-data/outputs/slice.tgz -T /tmp/kit/list; ls -la /mnt/user-data/outputs/slice.tgz; cat /tmp/kit/list
