#!/usr/bin/env bash
set -euo pipefail

# Genera un par de claves RSA de 2048 bits para firmar y verificar JWT con RS256.
# Uso (desde la raíz del proyecto):
#   bash shared-keys/keypair.sh
#
# Las claves se guardan en:
#   shared-keys/shared-keys-private/private.pem  -> microservice-auth (firma)
#   shared-keys/shared-keys-public/public.pem    -> resto de microservicios (verificación)

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
PRIVATE_DIR="$SCRIPT_DIR/shared-keys-private"
PUBLIC_DIR="$SCRIPT_DIR/shared-keys-public"
PRIVATE_KEY="$PRIVATE_DIR/private.pem"
PUBLIC_KEY="$PUBLIC_DIR/public.pem"

if ! command -v openssl >/dev/null 2>&1; then
  echo "Error: OpenSSL no está instalado o no está en el PATH." >&2
  exit 1
fi

mkdir -p "$PRIVATE_DIR" "$PUBLIC_DIR"

openssl genpkey -algorithm RSA -out "$PRIVATE_KEY" -pkeyopt rsa_keygen_bits:2048
openssl rsa -in "$PRIVATE_KEY" -pubout -outform PEM -out "$PUBLIC_KEY"

chmod 600 "$PRIVATE_KEY" 2>/dev/null || true
chmod 644 "$PUBLIC_KEY" 2>/dev/null || true

echo "Par de claves RSA generado correctamente:"
echo "  Privada: $PRIVATE_KEY"
echo "  Pública: $PUBLIC_KEY"
