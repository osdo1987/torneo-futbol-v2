#!/usr/bin/env bash
# Limpieza de disco de la VM App (logs y basura de Docker).
# Uso:  sudo bash scripts/limpiar-vm-app.sh
# No toca la base de datos ni los volúmenes de datos.
set -uo pipefail

echo "== Uso de disco ANTES =="
df -h / /var 2>/dev/null || df -h /

echo
echo "== Journal (systemd) =="
journalctl --disk-usage 2>/dev/null || true
sudo journalctl --vacuum-size=200M 2>/dev/null || true

echo
echo "== Logs del sistema con más de 7 días =="
sudo find /var/log -type f \( -name '*.gz' -o -name '*.1' -o -name '*.old' \) -mtime +7 -print -delete 2>/dev/null | wc -l

echo
echo "== Tamaño de Docker =="
sudo docker system df 2>/dev/null || true

echo
echo "== Build cache, imágenes colgadas y contenedores detenidos =="
sudo docker builder prune -f --filter until=24h 2>/dev/null || true
sudo docker image prune -f 2>/dev/null || true
sudo docker container prune -f 2>/dev/null || true
# OJO: no se hace 'volume prune' para no borrar datos de la BD si estuviera aquí.

echo
echo "== Logs de contenedores que superan 50 MB (json-file) =="
sudo sh -c 'find /var/lib/docker/containers -name "*-json.log" -size +50M -print -exec truncate -s 0 {} \;' 2>/dev/null || true

echo
echo "== Archivos de build sueltos en /tmp =="
sudo find /tmp -maxdepth 1 -type f -name 'deploy*.log' -size +10M -print -delete 2>/dev/null || true

echo
echo "== Uso de disco DESPUÉS =="
df -h / /var 2>/dev/null || df -h /

echo
echo "Listo. Si había contenedores caídos por falta de espacio, reiniciá Docker:"
echo "  sudo systemctl restart docker"
echo "  cd ~/torneo-futbol-v2 && docker-compose -f docker-compose.prod.yml up -d"
