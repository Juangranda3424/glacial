# Pasos para configurar Supabase

En el siguiente enlace encontrarás la documentación oficial de Supabase, donde se explica cómo crear un proyecto y configurar la base de datos: [Documentación oficial de Supabase](https://supabase.com/docs/guides/self-hosting/docker).

# Para Windows es necesario pasar archivos tipo CRLF a LF, para esto puedes usar el siguiente comando en Git Bash ANTES de iniciar el proyecto CON EL siguiente comando docker compose up -d:

**Solo cuando se esté trabajando en Windows y se configura por primera vez**

```bash
find volumes/ -type f -exec dos2unix {} +
```

