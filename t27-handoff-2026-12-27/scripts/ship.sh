#!/bin/bash
cd /tmp/w/s2
git -c user.name=Claude -c user.email=noreply@anthropic.com commit --no-gpg-sign -q -m "$1"
BASE=$(cat /tmp/w/main.sha)
git branch -f feat/passport-welcome-kit HEAD 2>/dev/null; git bundle create /tmp/w/x.bundle $BASE..feat/passport-welcome-kit 2>&1|tail -1; git bundle list-heads /tmp/w/x.bundle; cat /tmp/w/x.bundle > ~/mnt/playra/Downloads/t27-release-11/app.bundle
