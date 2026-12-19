#!/usr/bin/env bash
# Builds the app the suite runs against: a new app made from the official
# basic application template (yiisoft/yii2-app-basic) with the test app of
# this pack (site/): accounts kept in the database with roles (the role-based
# access manager in the database), the country table of the framework guide,
# and the pages the framework's code generator makes for it (a list in pages
# with sorting and filters, a record's page, add and change forms, deletion
# with a confirmation), behind the access control filter, with flash messages
# after each change. A DDEV project of type php with the web docroot (DDEV has
# no project type of its own for this framework), on the project's MariaDB.
#
# Settings (environment variables, all optional):
#   PROJECT_NAME       the DDEV project name                      (default yiisteps)
#   SITE_DIR           the project folder                         (default a new temporary folder)
#   PHP_VERSION        the PHP of the web container               (default 8.4)
#   TEMPLATE_VERSION   the application template release           (default 2.0.56)
#   ACCOUNT_PASSWORD   the password of the accounts below         (default the workspace's shared test password)
#   ENVIRONMENT        production or development                  (default production)
#   ACCOUNTS_ONLY      1: build nothing, make the accounts of the app in SITE_DIR again
#   COUNTS_ONLY        1: build nothing, print what the app holds (accounts, countries), to compare runs
#   MEMORY_LIMIT       the memory cap of each container           (default 1g; "" for none)
#   START_LOCK         a lock file: `ddev start` runs under `flock -x` on it (machines with several builds at once)
#
# The accounts are configuration: this script creates them and cucumber.js names
# them; the features never create or delete users.
#   administrator  administrator@example.com  may add, change and delete countries
#   editor         editor@example.com         may add and change countries
#   viewer         viewer@example.com         may only read the list and a country
#
# Only the open-source packages of the framework are installed: no paid
# package, no trial, no sign-in to any service.
set -euo pipefail

PROJECT_NAME="${PROJECT_NAME:-yiisteps}"
PHP_VERSION="${PHP_VERSION:-8.4}"
TEMPLATE_VERSION="${TEMPLATE_VERSION:-2.0.56}"
ENVIRONMENT="${ENVIRONMENT:-production}"
MEMORY_LIMIT="${MEMORY_LIMIT-1g}"
REPO_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")/../.." && pwd)"
SITE_DIR="${SITE_DIR:-$(mktemp -d)}"

case "$ENVIRONMENT" in
  production|development) ;;
  *) echo "ENVIRONMENT must be production or development, not \"$ENVIRONMENT\"." >&2; exit 1 ;;
esac

# The accounts (see the header). The password goes to the container in a file
# only its owner reads, never on a command line.
write_accounts() {
  if [ -n "${ACCOUNT_PASSWORD:-}" ]; then
    (umask 077; printf '%s\n' "$ACCOUNT_PASSWORD" > runtime/.webship-test-password)
    ddev exec env WEBSHIP_TEST_PASSWORD_FILE=runtime/.webship-test-password php yii webship-test/users < /dev/null || { rm -f runtime/.webship-test-password; exit 1; }
    rm -f runtime/.webship-test-password
  else
    ddev exec php yii webship-test/users < /dev/null
  fi
}

mkdir -p "$SITE_DIR"
cd "$SITE_DIR"

if [ "${ACCOUNTS_ONLY:-}" = "1" ]; then
  write_accounts
  exit 0
fi
if [ "${COUNTS_ONLY:-}" = "1" ]; then
  ddev exec php yii webship-test/counts < /dev/null
  exit 0
fi

# Node.js 24, the line of the Webship Workspace (the app itself needs none).
ddev config --project-type=php --docroot=web --project-name="$PROJECT_NAME" --php-version="$PHP_VERSION" --nodejs-version=24 --webserver-type=nginx-fpm
if [ -n "$MEMORY_LIMIT" ]; then
  cat > .ddev/docker-compose.memory.yaml <<YAML
# The memory cap of the containers of this project.
services:
  web:
    mem_limit: ${MEMORY_LIMIT}
  db:
    mem_limit: ${MEMORY_LIMIT}
YAML
fi
if [ -n "${START_LOCK:-}" ]; then
  flock -x "$START_LOCK" ddev start -y < /dev/null
else
  ddev start -y < /dev/null
fi

# The official basic application template, with Composer in the web container
# (its post-create script writes the cookie validation key).
ddev exec "rm -rf /tmp/app && composer create-project --no-interaction --no-progress yiisoft/yii2-app-basic:${TEMPLATE_VERSION} /tmp/app \
  && cp -a /tmp/app/. /var/www/html/ && rm -rf /tmp/app" < /dev/null

# The test app (site/ of this pack), wired into the template's configuration,
# then its tables and the role tables of the access manager.
cp -a "$REPO_DIR/site/." .
ddev exec php bin/webship-test-install.php < /dev/null
ddev exec php yii migrate --interactive=0 --migrationPath=@yii/rbac/migrations < /dev/null
ddev exec php yii migrate --interactive=0 < /dev/null

# The pages of the country table, made by the framework's code generator from
# the console, as its guide makes them in the browser: the model (on the test
# app's base class, which leaves a flash message after each change), then the
# list, the record's page and the forms (on the test app's base controller,
# which holds the access rules).
ddev exec "php yii gii/model --interactive=0 --overwrite=1 --tableName=country --modelClass=Country --ns='app\\models' --baseClass='app\\models\\WebshipTestRecord' \
  && php yii gii/crud --interactive=0 --overwrite=1 --modelClass='app\\models\\Country' --searchModelClass='app\\models\\CountrySearch' --controllerClass='app\\controllers\\CountryController' --baseControllerClass='app\\components\\WebshipTestController' --viewPath=@app/views/country" < /dev/null

write_accounts

# A test app behaves like a live one: production mode (no debug information,
# no debug toolbar, no code generator); development mode shows them.
ddev exec php bin/webship-test-mode.php "$ENVIRONMENT" < /dev/null

SITE_URL="$(ddev describe -j | python3 -c "import json,sys; print(json.load(sys.stdin)['raw']['primary_url'])")"
if [ -n "${GITHUB_ENV:-}" ]; then
  echo "LAUNCH_URL=$SITE_URL" >> "$GITHUB_ENV"
fi
FRAMEWORK="$(ddev composer show yiisoft/yii2 2>/dev/null | awk '$1 == "versions" {print $NF}' || true)"
echo "Built the application template ${TEMPLATE_VERSION} (framework ${FRAMEWORK:-unknown}) at $SITE_URL ($ENVIRONMENT)"
