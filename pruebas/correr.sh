#!/usr/bin/env bash
# Corre todas las pruebas de Sirena. Uso: bash pruebas/correr.sh  (desde la carpeta del repo)
# Requisitos: Node 18+, Python 3.10+, pip install playwright && python -m playwright install chromium
set -u
cd "$(dirname "$0")/.."
fallas=0
echo "== Integridad del contenido"
node pruebas/integridad.js . || fallas=$((fallas+1))
for f in pruebas/flujos_*.py; do
  echo "== $f"
  python3 "$f" . || fallas=$((fallas+1))
done
if [ "$fallas" -eq 0 ]; then echo "TODO EN VERDE"; else echo "HAY $fallas SUITE(S) CON FALLAS"; fi
exit "$fallas"
