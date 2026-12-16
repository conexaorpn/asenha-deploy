#!/bin/bash
# Auto-atualizador do site A SENHA: confere VERSAO no GitHub e baixa os arquivos novos
B=https://raw.githubusercontent.com/conexaorpn/asenha-deploy/main
S=/srv/asenha
NOVA=$(curl -fsS --max-time 20 "$B/VERSAO?t=$(date +%s)") || exit 0
ATUAL=$(cat /var/lib/asenha/versao 2>/dev/null || echo 0)
[ "$NOVA" = "$ATUAL" ] && exit 0
T=$(mktemp -d)
OK=1
for f in app.js index.html style.css musica.mp3 livro.json; do
  if curl -fsS --max-time 300 -o "$T/$f" "$B/$f?t=$NOVA"; then :; else echo "falhou $f"; rm -f "$T/$f"; fi
done
for f in app.js index.html style.css musica.mp3 livro.json; do [ -s "$T/$f" ] && cp "$T/$f" "$S/public/$f"; done
if curl -fsS --max-time 60 -o "$T/server.js" "$B/server.js?t=$NOVA" && [ -s "$T/server.js" ] && ! cmp -s "$T/server.js" "$S/server.js"; then
  cp "$T/server.js" "$S/server.js"; systemctl restart asenha
fi
echo "$NOVA" > /var/lib/asenha/versao
rm -rf "$T"
