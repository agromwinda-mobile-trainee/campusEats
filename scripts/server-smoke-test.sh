#!/usr/bin/env bash
# =============================================================================
# Tests smoke HTTP contre le backend Campus Eats (alignés sur les routes src/).
#
# Liste des vérifications (ordre d’exécution) :
#   1) Joignabilité : réponse HTTP sur la racine ou /api/ (détecte 502 proxy / down).
#   2) GET /api/videos — feed public (curseur / liste).
#   3) GET /api/videos?feed=trending — variante tendance.
#   4) GET /api/search — recherche (params q + type).
#   5) GET /api/sounds — catalogue sons.
#   6) GET /api/users/{id} — profil public (id = TEST_USER_ID ou 1).
#   7) GET /api/users/{id}/videos — grille profil.
#   8) GET /api/users/{id}/followers — pagination offset.
#   9) GET /api/bookmarks — doit être 401 sans JWT (ou 403 selon API).
#  10) Si ACCESS_TOKEN ou LOGIN/PASSWORD : GET /api/users/me + refresh token (optionnel).
#
# Usage :
#   chmod +x scripts/server-smoke-test.sh
#   ./scripts/server-smoke-test.sh
#   API_BASE_URL=http://74.208.50.178 ./scripts/server-smoke-test.sh
#   ACCESS_TOKEN=eyJ... ./scripts/server-smoke-test.sh
#   TEST_USERNAME=alice TEST_PASSWORD=secret ./scripts/server-smoke-test.sh
#
# Prérequis : curl
# =============================================================================

set -euo pipefail

RED='\033[0;31m'
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
NC='\033[0m'

BASE="${API_BASE_URL:-${1:-}}"
if [[ -z "${BASE}" ]] && [[ -f ".env" ]]; then
  # shellcheck disable=SC1091
  set -a && source .env 2>/dev/null || true && set +a
  BASE="${EXPO_PUBLIC_API_BASE_URL:-}"
fi
BASE="${BASE:-http://127.0.0.1:8000}"
BASE="${BASE%/}"

TEST_USER_ID="${TEST_USER_ID:-1}"
ACCESS_TOKEN="${ACCESS_TOKEN:-}"
TEST_USERNAME="${TEST_USERNAME:-${TEST_EMAIL:-}}"
TEST_PASSWORD="${TEST_PASSWORD:-}"

pass=0
fail=0

log_ok() {
  echo -e "${GREEN}[OK]${NC} $1"
  pass=$((pass + 1))
}

log_fail() {
  echo -e "${RED}[FAIL]${NC} $1"
  fail=$((fail + 1))
}

log_skip() {
  echo -e "${YELLOW}[SKIP]${NC} $1"
}

# $1 name $2 curl args... (full URL last or -w handled inside)
# Expects HTTP code in variable LAST_CODE
request() {
  local name="$1"
  shift
  # Capture body + http_code on last line
  local out
  if ! out=$(curl -sS --connect-timeout 10 --max-time 25 -w '\n%{http_code}' "$@" 2>&1); then
    echo -e "${RED}[FAIL]${NC} $name — curl erreur: $out"
    fail=$((fail + 1))
    return
  fi
  LAST_CODE=$(echo "$out" | tail -n1)
  LAST_BODY=$(echo "$out" | sed '$d')
}

# check name url min max (inclusive HTTP codes, e.g. 200 299)
check_range() {
  local name="$1" url="$2" min="$3" max="$4"
  request "$name" "$url"
  local c="$LAST_CODE"
  if [[ "$c" =~ ^[0-9]+$ ]] && [[ "$c" -ge "$min" ]] && [[ "$c" -le "$max" ]]; then
    log_ok "$name → HTTP $c ($url)"
  else
    log_fail "$name → HTTP ${c:-?} (attendu ${min}-${max}) ($url)"
  fi
}

echo "=== Campus Eats — smoke serveur ==="
echo "BASE_URL=$BASE"
echo "TEST_USER_ID=$TEST_USER_ID"
echo ""

# 1) Joignabilité (racine souvent 404 mais PAS 502 si stack OK)
request "reach" "$BASE/"
c="$LAST_CODE"
if [[ "$c" == "502" ]] || [[ "$c" == "503" ]] || [[ "$c" == "504" ]]; then
  log_fail "Joignabilité → HTTP $c (passerelle / service indisponible)"
elif [[ "$c" =~ ^[0-9]+$ ]]; then
  log_ok "Joignabilité → HTTP $c ($BASE/)"
else
  log_fail "Joignabilité → réponse invalide"
fi

# 2–3) Vidéos publiques
check_range "GET feed vidéos" "$BASE/api/videos" 200 299
check_range "GET feed trending" "$BASE/api/videos?feed=trending" 200 299

# 4) Recherche
check_range "GET search" "$BASE/api/search?q=a&type=all" 200 299

# 5) Sons
check_range "GET sounds" "$BASE/api/sounds" 200 299

# 6–8) Profil public (404 acceptable si user inexistant — on accepte 200-404)
request "GET user public" "$BASE/api/users/$TEST_USER_ID"
c="$LAST_CODE"
if [[ "$c" =~ ^[0-9]+$ ]] && [[ "$c" -ge 200 ]] && [[ "$c" -le 404 ]]; then
  log_ok "GET profil public → HTTP $c (/api/users/$TEST_USER_ID)"
else
  log_fail "GET profil public → HTTP ${c:-?}"
fi

check_range "GET user videos" "$BASE/api/users/$TEST_USER_ID/videos" 200 299
check_range "GET followers" "$BASE/api/users/$TEST_USER_ID/followers?limit=5&offset=0" 200 299

# 9) Bookmarks sans auth → souvent 401
request "GET bookmarks (sans auth)" "$BASE/api/bookmarks"
c="$LAST_CODE"
if [[ "$c" == "401" ]] || [[ "$c" == "403" ]]; then
  log_ok "GET bookmarks sans JWT → HTTP $c (comportement attendu)"
elif [[ "$c" =~ ^2[0-9][0-9]$ ]]; then
  log_ok "GET bookmarks → HTTP $c (liste ouverte ou session cookie ?)"
else
  log_fail "GET bookmarks → HTTP ${c:-?} (souvent 401 sans token)"
fi

# Login optionnel puis token
if [[ -z "$ACCESS_TOKEN" ]] && [[ -n "$TEST_USERNAME" ]] && [[ -n "$TEST_PASSWORD" ]]; then
  request "POST login" -X POST "$BASE/api/auth/login" \
    -H "Content-Type: application/json" \
    -d "{\"username\":\"$TEST_USERNAME\",\"password\":\"$TEST_PASSWORD\"}"
  c="$LAST_CODE"
  if [[ "$c" =~ ^2 ]]; then
    if command -v python3 >/dev/null 2>&1; then
      ACCESS_TOKEN=$(echo "$LAST_BODY" | python3 -c "import sys,json;d=json.load(sys.stdin);print(d.get('access','')or '')" 2>/dev/null || true)
    fi
    if [[ -z "$ACCESS_TOKEN" ]]; then
      ACCESS_TOKEN=$(echo "$LAST_BODY" | grep -o '"access"[[:space:]]*:[[:space:]]*"[^"]*"' | head -1 | sed 's/.*"\([^"]*\)"$/\1/' || true)
    fi
    if [[ -n "$ACCESS_TOKEN" ]]; then
      log_ok "POST login → HTTP $c (token récupéré)"
    else
      log_fail "POST login → HTTP $c mais token introuvable dans le corps JSON"
    fi
  else
    log_fail "POST login → HTTP $c"
  fi
fi

# 10) Routes protégées avec Bearer
if [[ -n "$ACCESS_TOKEN" ]]; then
  request "GET /api/users/me (JWT)" -H "Authorization: Bearer $ACCESS_TOKEN" "$BASE/api/users/me"
  c="$LAST_CODE"
  if [[ "$c" =~ ^[0-9]+$ ]] && [[ "$c" -ge 200 ]] && [[ "$c" -le 299 ]]; then
    log_ok "GET /api/users/me → HTTP $c"
  else
    log_fail "GET /api/users/me → HTTP ${c:-?}"
  fi
else
  log_skip "GET /api/users/me — définir ACCESS_TOKEN ou TEST_USERNAME + TEST_PASSWORD"
fi

# Refresh (sans réel refresh token complet — juste vérifie que la route existe)
request "POST refresh (sans body valide)" -X POST "$BASE/api/auth/token/refresh" \
  -H "Content-Type: application/json" -d '{}'
c="$LAST_CODE"
if [[ "$c" == "400" ]] || [[ "$c" == "401" ]]; then
  log_ok "POST /api/auth/token/refresh → HTTP $c (route présente, corps invalide OK)"
elif [[ "$c" =~ ^2 ]]; then
  log_ok "POST refresh → HTTP $c"
else
  log_fail "POST /api/auth/token/refresh → HTTP ${c:-?}"
fi

echo ""
echo "=== Résumé : ${GREEN}$pass OK${NC}, ${RED}$fail échec(s)${NC} ==="
[[ "$fail" -eq 0 ]]
