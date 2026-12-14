#!/bin/sh
# Compila la app y publica dist/ en la rama gh-pages (GitHub Pages).
set -e
cd "$(dirname "$0")/.."
npm run build
REMOTE=$(git remote get-url origin)
NAME=$(git config user.name); EMAIL=$(git config user.email)
cd dist
rm -rf .git
git init -q -b gh-pages
git config user.name "$NAME"; git config user.email "$EMAIL"; git config http.postBuffer 157286400
git add -A
git commit -q -m "Publicar $(date '+%Y-%m-%d %H:%M')"
git push -q -f "$REMOTE" gh-pages
rm -rf .git
echo "Publicado en GitHub Pages."
