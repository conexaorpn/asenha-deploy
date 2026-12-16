#!/bin/bash
cp /root/atualizar.sh /usr/local/bin/asenha-atualizar
chmod +x /usr/local/bin/asenha-atualizar
cat > /etc/systemd/system/asenha-atualizar.service <<'X'
[Unit]
Description=Atualiza o site A SENHA pelo GitHub
[Service]
Type=oneshot
ExecStart=/usr/local/bin/asenha-atualizar
X
cat > /etc/systemd/system/asenha-atualizar.timer <<'X'
[Unit]
Description=Confere atualizacoes do site A SENHA
[Timer]
OnBootSec=1min
OnUnitActiveSec=2min
[Install]
WantedBy=timers.target
X
systemctl daemon-reload
systemctl enable --now asenha-atualizar.timer
systemctl start asenha-atualizar.service
echo "AUTO-ATUALIZACAO ATIVA"
