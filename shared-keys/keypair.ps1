# Genera un par de claves RSA de 2048 bits para firmar y verificar JWT con RS256.
# Uso (desde la raíz del proyecto, en Windows):
#   powershell -ExecutionPolicy Bypass -File shared-keys/keypair.ps1
#
# Las claves se guardan en:
#   shared-keys/shared-keys-private/private.pem  -> microservice-auth (firma)
#   shared-keys/shared-keys-public/public.pem    -> resto de microservicios (verificación)

$ErrorActionPreference = "Stop"

$scriptDir  = Split-Path -Parent $MyInvocation.MyCommand.Path
$privateDir = Join-Path $scriptDir "shared-keys-private"
$publicDir  = Join-Path $scriptDir "shared-keys-public"
$privateKey = Join-Path $privateDir "private.pem"
$publicKey  = Join-Path $publicDir "public.pem"

if (-not (Get-Command openssl -ErrorAction SilentlyContinue)) {
    throw "OpenSSL no está instalado o no está en el PATH. Instálalo (por ejemplo con 'winget install ShiningLight.OpenSSL' o usando Git Bash) y vuelve a intentar."
}

New-Item -ItemType Directory -Force -Path $privateDir, $publicDir | Out-Null

openssl genpkey -algorithm RSA -out $privateKey -pkeyopt rsa_keygen_bits:2048
if ($LASTEXITCODE -ne 0) { throw "Falló la generación de la clave privada." }

openssl rsa -in $privateKey -pubout -outform PEM -out $publicKey
if ($LASTEXITCODE -ne 0) { throw "Falló la generación de la clave pública." }

Write-Host "Par de claves RSA generado correctamente:"
Write-Host "  Privada: $privateKey"
Write-Host "  Pública: $publicKey"
