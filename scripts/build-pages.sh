#!/usr/bin/env bash
# Static export of the app for GitHub Pages, written to ./out.
# Route handlers need a server, so they are moved aside for the build;
# on Pages, adding a link falls back to manual screenshots.
set -euo pipefail
cd "$(dirname "$0")/.."
BASE="${PAGES_BASE:-/designreferences}"
trap 'if [ -d .api-aside ]; then rm -rf src/app/api; mv .api-aside src/app/api; fi' EXIT
mv src/app/api .api-aside
rm -rf .next out
PAGES_BASE="$BASE" npx next build
touch out/.nojekyll
echo "Built ./out for base path $BASE"
