#!/bin/sh
# Swap one stateless service (api or web) for its new image without a gap:
#   1. start a second container from the current compose config next to the old one;
#   2. wait until Docker reports it healthy (its healthcheck in docker-compose.yml);
#   3. ask it for the busiest pages, so its first readers don't wait while it fills its memory;
#   4. stop the old one (SIGTERM: both apps finish their open requests first) and remove it.
# While both run, Docker's DNS answers the service name with both, and Caddy retries a request
# whose connection fails (lb_try_duration in the Caddyfile), so no request meets an empty name.
# If the new container never gets healthy, or the new web answers none of the pages in step 3, it is
# removed and the old one keeps serving; exit 1.
#
# Usage (in /opt/irs-az, after `docker compose pull`): sh rollout.sh api
set -eu
cd "$(dirname "$0")"
svc=$1
timeout=${ROLLOUT_TIMEOUT:-240}   # seconds; the API runs its migrations before it answers

old=$(docker compose ps -q "$svc")
if [ -z "$old" ]; then
  echo "$svc: not running, starting it"
  docker compose up -d --no-deps --wait "$svc"
  exit 0
fi
if [ "$(echo "$old" | wc -l)" -ne 1 ]; then
  echo "$svc: expected one running container, found: $old" >&2
  exit 1
fi

# --no-recreate leaves the old container as it is; the added one gets the new image and config
docker compose up -d --no-deps --no-recreate --scale "$svc=2" "$svc"
new=$(docker compose ps -q "$svc" | grep -v "^$old$" || true)
if [ -z "$new" ]; then
  echo "$svc: the new container did not start" >&2
  exit 1
fi
echo "$svc: $(docker inspect -f '{{.Name}}' "$new") started next to $(docker inspect -f '{{.Name}}' "$old")"

waited=0
while :; do
  state=$(docker inspect -f '{{.State.Status}} {{if .State.Health}}{{.State.Health.Status}}{{end}}' "$new")
  case "$state" in
    "running healthy") break ;;
    running*) ;;
    *) waited=$timeout ;;   # exited or restarting: give up now
  esac
  if [ "$waited" -ge "$timeout" ]; then
    echo "$svc: new container not healthy ($state) after ${waited}s; keeping the old one" >&2
    docker logs --tail 50 "$new" >&2 || true
    docker rm -f "$new" > /dev/null
    exit 1
  fi
  sleep 2
  waited=$((waited + 2))
done
echo "$svc: healthy after ${waited}s"

# A new container starts with nothing in memory, and the deploy empties the edge cache: the first
# reader of each page would wait for all of it (2.9 s for /works). Ask for the busiest pages here,
# while the old container still serves. A page that fails is only reported, unless web answers none
# of them: its healthcheck asks only for /robots.txt, so it can be healthy with every page timing
# out (2026-12-26)
case "$svc" in
  api) warm='http://localhost:4000/api/works?sort=popular&books=whole&incipit=az&limit=30 http://localhost:4000/api/tags http://localhost:4000/api/works/catalog' ;;
  web) warm=$(for p in / /works /authors /collections /tags; do for l in "" /ru /en; do echo "http://localhost:3000$l${p%/}"; done; done | tr '\n' ' ') ;;
  *) warm='' ;;
esac
if [ -n "$warm" ]; then
  rc=0
  docker exec "$new" node -e '
    (async () => {
      const start = Date.now(); let ok = 0;
      const urls = process.argv[1].trim().split(/\s+/);
      for (const u of urls) {
        const r = await fetch(u, { redirect: "manual", signal: AbortSignal.timeout(15000) }).catch((e) => ({ status: e.message }));
        if (r.status === 200) { await r.text(); ok++; } else console.log("warm-up: " + u + " " + r.status);
      }
      console.log("warmed " + ok + " of " + urls.length + " in " + (Date.now() - start) + " ms");
      if (ok === 0) process.exitCode = 3;
    })()' "$warm" || rc=$?
  if [ "$rc" -eq 3 ] && [ "$svc" = web ]; then
    echo "$svc: the new container answered none of the warm-up pages; keeping the old one" >&2
    docker logs --tail 50 "$new" >&2 || true
    docker rm -f "$new" > /dev/null
    exit 1
  elif [ "$rc" -ne 0 ]; then
    echo "$svc: warm-up failed, going on" >&2
  fi
fi
echo "$svc: stopping the old container"

docker stop -t 30 "$old" > /dev/null
docker rm "$old" > /dev/null
echo "$svc: done"
