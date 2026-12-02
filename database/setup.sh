#!/usr/bin/env bash
# Cria o banco da EJ Agenda e aplica migrações + dados iniciais.
# Uso: ./setup.sh <nome_do_banco> [--test]
set -euo pipefail
cd "$(dirname "$0")"

DB="${1:-ej_agenda}"
createdb "$DB" 2>/dev/null || echo "Banco $DB já existe, aplicando scripts..."

for f in migrations/*.sql seeds/*.sql; do
  echo ">> $f"
  psql -d "$DB" -v ON_ERROR_STOP=1 -q -f "$f"
done

if [[ "${2:-}" == "--test" ]]; then
  echo ">> Rodando testes"
  psql -d "$DB" -v ON_ERROR_STOP=1 -q -f tests/test_regras_agenda.sql
fi

echo "Pronto: banco $DB configurado."
