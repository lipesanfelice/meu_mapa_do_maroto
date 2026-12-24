#!/bin/sh
# Abre o Mapa da Casa. Também é usado pelo iniciar-mac.command.
cd "$(dirname "$0")" || exit 1
PATH="$PATH:/opt/homebrew/bin:/usr/local/bin"

if command -v node >/dev/null 2>&1; then
  node scripts/iniciar.mjs && exit 0
else
  echo
  echo "Falta o Node.js, o programa gratuito que faz o app funcionar."
  echo "Instale a versão LTS em https://nodejs.org/pt/download e abra este arquivo de novo."
  command -v open >/dev/null 2>&1 && open "https://nodejs.org/pt/download"
fi

# A janela não some antes de dar tempo de ler.
if [ -t 0 ]; then
  echo
  printf 'Aperte Enter para fechar.'
  read -r _
fi
exit 1
