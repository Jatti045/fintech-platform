#!/usr/bin/env bash
set -euo pipefail

base_sha=$(git rev-parse --verify "${1:?Pass the base revision}^{commit}")
prefix="fundleaf-rehearsal-$$"
network="$prefix"
postgres="$prefix-postgres"
redis="$prefix-redis"
app="$prefix-api"
base_image="$prefix:base"
candidate_image="$prefix:candidate"
scratch=$(mktemp -d)
# Runtime-only fixture keys. The isolated databases contain no provider data.
export PLAID_ACCESS_TOKEN_SECRET
PLAID_ACCESS_TOKEN_SECRET=$(openssl rand -hex 32)
export JWT_SECRET_KEY
JWT_SECRET_KEY=$(openssl rand -hex 32)

cleanup() {
  docker rm -f -v "$app" "$redis" "$postgres" >/dev/null 2>&1 || true
  docker network rm "$network" >/dev/null 2>&1 || true
  docker image rm "$base_image" "$candidate_image" >/dev/null 2>&1 || true
  rm -rf "$scratch"
}
trap cleanup EXIT

# The historical build uses its own Dockerfile and source from the exact base.
git archive "$base_sha:fintech-api" | docker build -t "$base_image" -
docker build -t "$candidate_image" fintech-api
probe_image=curlimages/curl:8.12.1
docker pull "$probe_image"
docker network create --internal "$network"
docker run -d --name "$postgres" --network "$network" --network-alias postgres \
  -e POSTGRES_PASSWORD=rehearsal postgres:16
docker run -d --name "$redis" --network "$network" --network-alias redis redis:7-alpine

sql() {
  docker exec -i "$postgres" psql -X -v ON_ERROR_STOP=1 -At -U postgres -d "$@"
}

for attempt in {1..30}; do
  if docker exec "$postgres" pg_isready -h 127.0.0.1 -U postgres &&
     docker exec "$redis" redis-cli ping | grep -qx PONG; then
    break
  fi
  sleep 2
done

sql postgres <<'SQL'
CREATE DATABASE fresh;
CREATE DATABASE upgrade;
SQL

start_and_probe() {
  local image=$1 database=$2 migrate=${3:-false}
  docker run -d --name "$app" --network "$network" --network-alias api \
    -e "DB_URL=jdbc:postgresql://postgres:5432/$database" \
    -e DB_USERNAME=postgres -e DB_PASSWORD=rehearsal \
    -e "APP_DATABASE_MIGRATE_ON_STARTUP=$migrate" \
    -e REDIS_HOST=redis -e PLAID_ACCESS_TOKEN_SECRET -e JWT_SECRET_KEY "$image"
  for attempt in {1..45}; do
    if response=$(docker run --rm --network "$network" "$probe_image" \
      --fail --silent --max-time 2 http://api:8080/api/health) &&
      jq -e '.success == true' <<<"$response" >/dev/null; then
      docker rm -f "$app"
      return
    fi
    if [[ $(docker inspect --format '{{.State.Running}}' "$app") == false ]]; then
      break
    fi
    sleep 2
  done
  docker logs "$app" >&2
  return 1
}

migration_history() {
  sql "$1" -c 'SELECT version, description, checksum, success
    FROM flyway_schema_history ORDER BY installed_rank'
}

echo "Fresh startup with the candidate image"
start_and_probe "$candidate_image" fresh true
start_and_probe "$candidate_image" fresh
migration_history fresh > "$scratch/fresh-history"
test -s "$scratch/fresh-history"

echo "Validate the aggregate-only financial census against the fresh schema"
sql fresh < docs/audits/fintech-api/financial-association-census.sql > "$scratch/census"
grep -Fxq '0|0|0|0|0|0' "$scratch/census"

echo "Create and snapshot the schema from base $base_sha"
start_and_probe "$base_image" upgrade true
start_and_probe "$base_image" upgrade
migration_history upgrade > "$scratch/base-history"
test -s "$scratch/base-history"
docker exec "$postgres" pg_dump --format=custom -U postgres upgrade > "$scratch/base.dump"

echo "Upgrade the base schema with the same candidate image"
start_and_probe "$candidate_image" upgrade true
start_and_probe "$candidate_image" upgrade
migration_history upgrade > "$scratch/upgraded-history"
diff -u "$scratch/fresh-history" "$scratch/upgraded-history"

echo "Restore the pre-upgrade snapshot and probe the base image"
sql postgres <<'SQL'
DROP DATABASE upgrade;
CREATE DATABASE upgrade;
SQL
docker exec -i "$postgres" pg_restore --exit-on-error -U postgres -d upgrade < "$scratch/base.dump"
start_and_probe "$base_image" upgrade
migration_history upgrade > "$scratch/restored-history"
diff -u "$scratch/base-history" "$scratch/restored-history"
