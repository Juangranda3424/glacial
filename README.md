# Para Iniciar un microservicio nuevo con NodeJS con TypeScript y PNPM

Como primer paso, es necesario instalar PNPM de manera global en tu sistema, para ello puedes ejecutar el siguiente comando:

```bash
npm install -g pnpm
``` 

Una vez que tienes PNPM instalado, puedes crear un nuevo proyecto con el siguiente comando:

```bash
pnpm init
```

Luego, es necesario instalar las dependencias necesarias para trabajar con TypeScript. Puedes hacerlo ejecutando el siguiente comando:

```bash
pnpm add express

pnpm add -D nodemon 

pnpm add dotenv cors zod @supabase/supabase-js

pnpm add -D typescript tsx @types/node @types/express @types/cors

```

### Configurar TypeScript (tsconfig.json)

Genera el archivo de configuración de TypeScript ejecutando:

```bash
pnpm tsc --init
```

### Para iniciar el cada microservicio, es necesario agregar un script en el archivo `package.json` para ejecutar el servidor con nodemon. Puedes agregar el siguiente script:


Cada microservicio tendrá un archivo `app.ts` dentro de la carpeta `src`, el cual será el punto de entrada para el servidor. El script para iniciar el servidor con nodemon se verá de la siguiente manera:

```json
"dev": "nodemon --watch src --ext ts,json --exec tsx src/app.ts",
"build": "tsc",
"start": "node dist/app.js"
```

Con esto, podrás iniciar el servidor de tu microservicio ejecutando el siguiente comando:

```bash
pnpm dev

pnpm build && pnpm start
```


# Estructura de el nombre de los archivos

Para la estructura de los archivos, se recomienda seguir una convención de nombres clara y consistente por lo que se nombrar usando camelCase todos los archivos de la siguiente manera:

```
user.service.ts
order.service.ts
product.service.ts
```

# Para iniciar un microservicio nuevo con Python y FastAPI

Cada microservicio tendrá un archivo `app.py` dentro de la carpeta `src`, el cual será el punto de entrada para el servidor. Para iniciar el servidor, puedes ejecutar el siguiente comando:


Como primer paso, es necesario instalar las dependencias necesarias para trabajar con FastAPI. Puedes hacerlo ejecutando el siguiente comando:

```bash
pip install -r requirements.txt
```

```bash
cd microservice-commercial
python -m src.app
```

# Estructura de el nombre de los archivos

Para la estructura de los archivos, se recomienda seguir una convención de nombres clara y consistente por lo que se nombrar usando snake_case todos los archivos de la siguiente manera:

```
user_service.py
order_service.py
product_service.py
```

# Arquitectura de carpetas para cada microservicio

Para la arquitectura de carpetas, se recomienda seguir una estructura clara y organizada para cada microservicio. A continuación, se muestra un ejemplo de cómo podría ser la estructura de carpetas para un microservicio:


Como ejemplo tenemos el microservicio de `auth-service`, el cual sirve de ejemplo para la estructura de carpetas y archivos dentro de cada microservicio.
```
src/
├── controllers/
├── models/
├── routes/
├── services/
├── dto/
├── config/
├── middlewares/
├── repositories/
```

o 

```
src/
├── controllers/
├── entities/
├── routes/
├── services/
├── dto/
├── config/
├── middlewares/
├── repositories/
```

# Commits Semánticos

Se recomienda seguir una convención de commits semánticos para mantener un historial de cambios claro y organizado. A continuación, se muestra un ejemplo de cómo podrían ser los mensajes de commit:

```
feat: Agregar nueva funcionalidad para autenticación de usuarios
fix: Corregir error en la validación de datos en el servicio de productos
docs: Actualizar documentación del microservicio de órdenes
refactor: Refactorizar código para mejorar la legibilidad en el servicio de usuarios
test: Agregar pruebas unitarias para el servicio de autenticación
chore: Actualizar dependencias del proyecto
```

# Instrucciones para la generación de claves RSA

Los microservicios usan JWT firmados con **RS256**: `microservice-auth` firma con la llave privada y los demás microservicios (`microservice-commercial`, `microservice-inventory-kardex`, etc.) verifican con la llave pública. Todos deben compartir el mismo par de claves.

El par se genera con OpenSSL usando los scripts de la carpeta `shared-keys`:

```
shared-keys/
├── keypair.sh                              # Linux / macOS / Git Bash
├── keypair.ps1                             # Windows (PowerShell)
├── shared-keys-private/private.pem         # llave privada (solo auth la lee)
└── shared-keys-public/public.pem           # llave pública
```

### Requisito

Tener OpenSSL instalado y disponible en el `PATH`:

```bash
openssl version
```

En Windows puedes instalarlo con `winget install ShiningLight.OpenSSL` o usar la versión incluida con Git para Windows.

### Generar las claves

Desde la raíz del proyecto, ejecuta el script según tu sistema operativo:

```bash
# Linux, macOS o Git Bash
bash shared-keys/keypair.sh
```

```powershell
# Windows (PowerShell)
powershell -ExecutionPolicy Bypass -File shared-keys/keypair.ps1
```

Ambos scripts generan un par RSA de 2048 bits, crean las carpetas si no existen y dejan los archivos en las rutas que ya usan los `.env`:

```
PRIVATE_KEY=../shared-keys/shared-keys-private/private.pem
PUBLIC_KEY=../shared-keys/shared-keys-public/public.pem
```

### Verificar que el par es correcto

Las dos llaves deben tener el mismo módulo RSA:

```bash
openssl rsa -in shared-keys/shared-keys-private/private.pem -noout -modulus
openssl rsa -pubin -in shared-keys/shared-keys-public/public.pem -noout -modulus
```

Si el resultado de ambos comandos es idéntico, la llave pública corresponde a la privada y los tokens firmados por `microservice-auth` podrán verificarse en el resto de microservicios.

### Consideraciones

- **Nunca subas las llaves al repositorio.** `shared-keys/.gitignore` ya excluye `private.pem` y `public.pem`; compártelas por un canal seguro (gestor de secretos, variables de CI, etc.).
- Al rotar las claves hay que generar un par nuevo y reiniciar **todos** los microservicios: los tokens emitidos con la llave anterior dejarán de ser válidos.
- En Docker, `docker-compose.yml` monta `shared-keys-private` (solo en auth) y `shared-keys-public` (en los demás servicios) como volúmenes de solo lectura, así que basta con regenerar los archivos y volver a levantar los contenedores.

# Pruebas unitarias

Cada microservicio tiene su propia suite de pruebas. Todas se ejecutan desde un único workflow (`.github/workflows/ci.yml`), pero cada una corre en un **job independiente**, así que un fallo o una re-ejecución de un microservicio no afecta a los demás.

| Microservicio | Framework | Comando | Job en CI |
| --- | --- | --- | --- |
| `microservice-auth` | Vitest | `pnpm test` | `test-auth` |
| `microservice-commercial` | Pytest | `pytest` | `test-commercial` |
| `microservice-inventory-kardex` | Vitest | `pnpm test` | `test-inventory-kardex` |

### Ejecutar las pruebas localmente

Node.js / TypeScript:

```bash
cd microservice-auth
pnpm install
pnpm test
```

```bash
cd microservice-inventory-kardex
pnpm install
pnpm test
```

Python / FastAPI:

```bash
cd microservice-commercial
python -m venv .venv
# Windows
.\.venv\Scripts\python -m pip install -r requirements.txt -r requirements-dev.txt
.\.venv\Scripts\python -m pytest
# Linux / macOS
# source .venv/bin/activate
# pip install -r requirements.txt -r requirements-dev.txt
# pytest
```

### Cómo funcionan en CI

- El workflow se dispara con `push` a `dev`/`test`/`main`, con `pull_request` hacia `test`/`main` y manualmente (`workflow_dispatch`).
- Los jobs `test-auth`, `test-commercial` y `test-inventory-kardex` corren en paralelo y de forma aislada: puedes re-ejecutar solo el que falló desde la pestaña **Actions**.
- Las pruebas no requieren secretos ni base de datos: generan un par de claves RSA efímero y usan credenciales dummy de Supabase, de modo que nunca tocan los servicios reales.