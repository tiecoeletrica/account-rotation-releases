#!/bin/bash
# Desinstalador do ClaudEco para Mac. Apaga tudo o que o app gravou neste Mac, para começar do zero:
#   curl -fsSL https://raw.githubusercontent.com/tiecoeletrica/account-rotation-releases/main/uninstall.sh | bash
#
# O que sai: o app (~/Library/Application Support/AccountRotation e ~/Applications/ClaudEco.app), a pasta da extensão
# (~/Library/Application Support/ClaudEco), os dados das contas (~/.claude/account-rotation, claude-hub, claude-seats),
# a statusline no ~/.claude/settings.json (volta a de antes do app, ou sai) e as pastas temporárias.
# O que fica: o login do Claude Code e do Claude Desktop e o Google Chrome. A extensão sai à mão, em chrome://extensions.
#
# Variáveis para teste: AR_BASE (pasta da instalação), AR_APLICATIVOS (onde está o .app)
set -uo pipefail

BASE="${AR_BASE:-$HOME/Library/Application Support/AccountRotation}"
APLICATIVOS="${AR_APLICATIVOS:-$HOME/Applications}"
CLAUDE="${CLAUDE_CONFIG_DIR:-$HOME/.claude}"
SETTINGS="$CLAUDE/settings.json"

passo() { printf '\n\033[32m> %s\033[0m\n' "$1"; }
apagar() { [ -e "$1" ] || return 0; rm -rf "$1" && echo "  apagado: $1" || printf '\033[33m  Não consegui apagar %s\033[0m\n' "$1"; }

printf '\033[36mDesinstalando o ClaudEco\033[0m\n'

# 1. Fecha o app: o servidor e os Chromes dele (o do dia a dia não é tocado)
passo "Fechando o ClaudEco..."
for marca in "$BASE" "$CLAUDE/claude-seats" "claudeco-login-"; do pkill -f "$marca" 2>/dev/null; done
sleep 2

# 2. Statusline: devolve a de antes do app (guardada em statusline.json), ou tira a chave
passo "Devolvendo a statusline do Claude Code..."
NODE="$BASE/node/bin/node"
if [ -f "$SETTINGS" ] && [ -x "$NODE" ]; then
  "$NODE" -e '
const fs = require("fs");
const [arq, guardado] = process.argv.slice(1);
let anterior = null; try { anterior = JSON.parse(fs.readFileSync(guardado, "utf8")).anterior || null; } catch {}
const cfg = JSON.parse(fs.readFileSync(arq, "utf8") || "{}");
const cmd = cfg.statusLine?.command || "";
if (!/statusline\.mjs/.test(cmd) || !/AccountRotation/i.test(cmd)) { console.log("  a statusline não é a do ClaudEco: ficou como está"); process.exit(0); }
if (anterior) { cfg.statusLine.command = anterior; console.log("  voltou a statusline de antes: " + anterior); }
else { delete cfg.statusLine; console.log("  statusline do ClaudEco tirada"); }
const tmp = arq + "." + process.pid + ".tmp";
fs.writeFileSync(tmp, JSON.stringify(cfg, null, 2) + "\n");
fs.renameSync(tmp, arq);
' "$SETTINGS" "$BASE/statusline.json" || printf '\033[33m  Não consegui mexer no settings.json: tire a chave statusLine à mão\033[0m\n'
elif [ -f "$SETTINGS" ]; then
  printf '\033[33m  O Node do app não está mais aqui: se a statusline do ClaudEco continuar no settings.json, tire a chave statusLine à mão\033[0m\n'
fi
apagar "$SETTINGS.account-rotation.bak"

# 3. Os dados das contas, o app e os restos
passo "Apagando os dados das contas e o app..."
apagar "$CLAUDE/account-rotation"
apagar "$CLAUDE/claude-hub"
apagar "$CLAUDE/claude-seats"
apagar "$HOME/Library/Application Support/ClaudEco"
apagar "$BASE"
apagar "$APLICATIVOS/ClaudEco.app"
for d in "${TMPDIR:-/tmp}"/claudeco-login-* "${TMPDIR:-/tmp}"/claudeco-gravacoes; do apagar "$d"; done

passo "Pronto! O ClaudEco saiu deste Mac."
echo '  Falta só tirar a extensão do Chrome: abra chrome://extensions e clique em "Remover" no ClaudEco.'
echo '  O login do Claude Code e do Claude Desktop continua: a conta em uso segue logada.'
printf '\n\033[36mPara instalar de novo, do zero:\033[0m\n'
echo '  curl -fsSL https://raw.githubusercontent.com/tiecoeletrica/account-rotation-releases/main/install.sh | bash'
