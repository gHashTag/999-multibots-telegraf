F=/mnt/user-data/uploads/playra/Downloads/t27-release-11/fresh.tgz
mkdir -p /tmp/base.$$ && tar xzf $F -C /tmp/base.$$ && ln -sfn /tmp/base.$$/apps/vibee-editor /tmp/baseE && sed -i 's#/tmp/base21/#/tmp/baseE/#g' /tmp/kit/pack.sh && tar xzf $F -C /home/claude/vt && echo synced
