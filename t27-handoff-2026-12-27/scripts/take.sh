set -u
cd /tmp/w/s2/apps/vibee-editor && { [ -n "${SKIP:-}" ] || tar xzf ~/mnt/playra/Downloads/t27-release-11/slice.tgz; }
cd /tmp/w/s2
git add -A apps/vibee-editor scripts/t27-specs.json
F=$(git diff --cached --name-only --diff-filter=AM | grep -E '\.(ts|tsx|css|json|md)$')
node node_modules/prettier/bin/prettier.cjs --write --log-level warn $F
git add -A apps/vibee-editor scripts/t27-specs.json
echo "== tsc"; (cd apps/vibee-editor/player; P=$(ls -d node_modules/typescript ../../../node_modules/typescript 2>/dev/null | head -1); node $P/bin/tsc -p tsconfig.app.json --noEmit 2>&1 | head -40)
(cd apps/vibee-editor/render; P=$(ls -d node_modules/typescript ../../../node_modules/typescript 2>/dev/null | head -1); node $P/bin/tsc -p tsconfig.json --noEmit 2>&1 | grep -E "^(src/(crew|rooms|chats|promo|files|onboarding|passport)|passport-server)" | head -20)
echo "== eslint"; (cd apps/vibee-editor/player; L=$(git diff --cached --name-only --relative --diff-filter=AM -- src | grep -E "\.tsx?$"); [ -n "$L" ] && node node_modules/eslint/bin/eslint.js $L 2>&1 | tail -30)
echo "== guards"; node scripts/t27-only-guard.cjs staged 2>&1 | tail -5; node scripts/no-cyrillic-guard.cjs staged 2>&1 | tail -20; ./scripts/security-token-guard.sh staged 2>&1 | tail -3; node scripts/check-t27-specs.mjs 2>&1 | tail -6
git status --short | head -50
