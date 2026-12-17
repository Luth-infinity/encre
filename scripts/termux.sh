#!/data/data/com.termux/files/usr/bin/bash
# Installe (ou met à jour) Encre sur un téléphone Android, dans Termux.
#
#   curl -fsSL https://raw.githubusercontent.com/Luth-infinity/encre/main/scripts/termux.sh | bash
#
# Ensuite : `encre` lance Encre et ouvre l'interface dans le navigateur.
# Le paquet vient de la dernière release GitHub (construit par l'action
# Release) : rien n'est compilé sur le téléphone.
set -euo pipefail

DOSSIER="$HOME/encre"
PAQUET="https://github.com/Luth-infinity/encre/releases/latest/download/encre-telephone.tar.gz"

echo "› Outils de Termux (Node, git, ripgrep, GitHub CLI)"
pkg update -y >/dev/null
pkg install -y nodejs-lts git ripgrep gh curl termux-api >/dev/null

if ! command -v claude >/dev/null; then
  echo "› Claude Code"
  npm install -g @anthropic-ai/claude-code
fi

echo "› Encre"
mkdir -p "$DOSSIER"
curl -fL "$PAQUET" | tar xz -C "$DOSSIER"
(cd "$DOSSIER" && npm install --omit=dev --no-audit --no-fund >/dev/null)

# `termux-wake-lock` : sans lui, Android endort Termux écran éteint et Tako s'arrête en plein travail.
cat > "$PREFIX/bin/encre" <<EOF
#!/data/data/com.termux/files/usr/bin/bash
termux-wake-lock 2>/dev/null || true
cd "$DOSSIER" && exec node out/serveur/index.js "\$@"
EOF
chmod +x "$PREFIX/bin/encre"

echo
echo "Encre est installé."
if [ ! -f "$HOME/.claude/.credentials.json" ]; then
  echo "1. Connecte Claude Code une fois : tape « claude » puis /login."
  echo "2. Tape « encre »."
else
  echo "Tape « encre »."
fi
