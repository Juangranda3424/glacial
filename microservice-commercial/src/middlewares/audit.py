import json
import logging
from datetime import datetime, timezone

logger = logging.getLogger("glacial.security.audit")


def log_access_denied(
    status: int,
    reason: str,
    method: str = "",
    path: str = "",
    ip: str | None = None,
    user_id: str | None = None,
) -> None:
    """Registra intentos 401/403 como evento de seguridad estructurado."""
    entry = {
        "evento": "ACCESS_DENIED",
        "fecha": datetime.now(timezone.utc).isoformat(),
        "status": status,
        "metodo": method,
        "ruta": path,
        "ip": ip,
        "usuario": user_id,
        "motivo": reason,
    }
    logger.warning("ACCESS_DENIED %s", json.dumps(entry, ensure_ascii=False, default=str))
