#!/bin/sh
set -eu
set --
if git ls-remote --exit-code origin refs/heads/gh-pages >/dev/null; then
  git fetch origin gh-pages
  set -- -p FETCH_HEAD
fi
revision=$(git commit-tree HEAD:public "$@" -m "Publish $(git rev-parse --short HEAD)")
git push origin "$revision:refs/heads/gh-pages"
