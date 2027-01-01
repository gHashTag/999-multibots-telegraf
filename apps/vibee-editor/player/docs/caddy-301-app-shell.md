# DRAFT — NOT APPLIED. App shell unification: permanent 301 redirects from the

# old Queen/board addresses to /game. Review with the owner, then apply via the

# deploy gate (Caddy on the VPS for app.t27.ai; nginx default.conf.template for

# the player container image). Client-side Navigate in src/App.tsx already

# covers /queen and /hive for bookmarks opened in the browser; this adds the

# server-side 301 so external links and bare address-bar visits also land on

# /game. Hash fragments (/queen/#/queen?tab=kanban) are never sent to the

# server, so they can only be redirected client-side (already done).

# --- Caddy (/etc/caddy/Caddyfile on the VPS, app.t27.ai block) ---------------

# Add inside the app.t27.ai site block, before the reverse_proxy to the

# t27ai-editor container (127.0.0.1:8099):

@oldQueen path /queen
@oldHive path /hive /hive/\*

redir @oldQueen /game 301
redir @oldHive /game 301

# Note: /queen/ (with trailing slash and a path) serves the built-in board copy

# at /queen/index.html and must NOT be redirected — that block stays untouched.

# Only the exact top-level /queen and /hive addresses move to /game.

# --- nginx (apps/vibee-editor/nginx/default.conf.template, player image) -----

# Add inside the server block, before `location /`:

map $uri $old_app_address {
default 0;
^/queen$ 1;
^/hive$ 1;
^/hive/.\* 1;
}

if ($old_app_address) {
return 301 /game;
}

# Same caveat: /queen/ (board copy) is excluded by the ^/queen$ anchor.

# --- What is NOT redirected (intentional) ------------------------------------

# /queen/... — the board copy built into this server at /queen/index.html;

# stays at its address (the Hive tab frames it).

# /queen/#... — hash fragment, server never sees it; client-side Navigate

# in App.tsx sends it to /game/<view>.
