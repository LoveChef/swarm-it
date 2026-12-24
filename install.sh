#!/bin/sh
# Installs the skill for the current user. Pass --uninstall to remove it.
set -eu

src=$(CDPATH='' cd -- "$(dirname -- "$0")" && pwd)/skills/swarm-it
skills=${CLAUDE_CONFIG_DIR:-$HOME/.claude}/skills
dest=$skills/swarm-it

case ${1:-} in
  '' | --uninstall) ;;
  *) echo "Usage: $0 [--uninstall]" >&2; exit 2 ;;
esac

# Only ever replace or remove our own skill.
if [ -L "$dest" ] || { [ -e "$dest" ] && [ ! -f "$dest/engine/swarm.js" ]; }; then
  echo "$dest exists and was not made by this installer. Move it and try again." >&2
  exit 1
fi

if [ "${1:-}" = --uninstall ]; then
  rm -rf -- "$dest"
  echo "Removed $dest"
  exit 0
fi

mkdir -p -- "$skills"
tmp=$(mktemp -d "$skills/.swarm-it.XXXXXX")
trap 'rm -rf -- "$tmp"' EXIT
cp -R "$src" "$tmp/swarm-it"
rm -rf -- "$dest"
mv -- "$tmp/swarm-it" "$dest"
echo "Installed to $dest"
echo "Start a new Claude Code session and type /swarm-it"
