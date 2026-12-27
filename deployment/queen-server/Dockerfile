# The Queen's data server without her bees: it fills the board of
# app.t27.ai/game with the open issues of GitHub and starts nobody.
#
# The code is gHashTag/trios, branch `queen`, pinned to a commit. Its own
# Dockerfile also builds Swift, Rust and Zig for the bees and their reviews;
# none of that is needed to read issues, so none of it is here.
FROM oven/bun:1.3.6 AS build
# Named, so that the release can remove this stage's 2 GB and nothing else.
LABEL queen-server=build
ARG TRIOS_REPO=https://github.com/gHashTag/trios.git
ARG TRIOS_REF=929307c1cfa360b40aeb69178c1592d92944b3e5
RUN apt-get update \
 && apt-get install -y --no-install-recommends git ca-certificates \
 && rm -rf /var/lib/apt/lists/*
WORKDIR /src
RUN git init -q . \
 && git fetch -q --depth 1 "$TRIOS_REPO" "$TRIOS_REF" \
 && git checkout -q FETCH_HEAD \
 && mkdir /app \
 && cd trios/agent-server \
 && cp -R package.json bun.lock apps packages specs /app/
WORKDIR /app
RUN bun install --frozen-lockfile --production --ignore-scripts --filter @browseros/server

FROM oven/bun:1.3.6
WORKDIR /app
COPY --from=build /app /app
COPY bees-off.sh /usr/local/bin/bees-off
RUN chmod 755 /usr/local/bin/bees-off \
 && mkdir -p /data/ws /data/res /data/exec \
 && chown -R bun:bun /data
USER bun
ENV HOME=/data \
    PORT=8080 \
    BROWSEROS_SERVER_HOST=0.0.0.0 \
    WORKSPACE_DIR=/data/ws \
    BROWSEROS_RESOURCES_DIR=/data/res \
    BROWSEROS_EXECUTION_DIR=/data/exec \
    TRIOS_QUEEND_PATH=/usr/local/bin/bees-off
EXPOSE 8080
CMD ["bun", "apps/server/src/index.ts"]
