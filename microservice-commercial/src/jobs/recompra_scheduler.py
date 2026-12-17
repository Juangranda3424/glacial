import asyncio
import logging
from datetime import datetime, timedelta

from src.services.perfil_consumo_service import perfil_consumo_service

logger = logging.getLogger("glacial.recompra_scheduler")

# Ejecuci?n semanal: cada 7 d?as.
INTERVAL_SECONDS = 7 * 24 * 60 * 60


async def _run_once() -> None:
    try:
        result = await perfil_consumo_service.generar_sugerencias_semanales()
        logger.info(
            "Sugerencias de recompra generadas: clientes=%s sugerencias=%s notificaciones=%s",
            result.get("clientes_procesados"),
            result.get("sugerencias_generadas"),
            result.get("notificaciones_creadas"),
        )
    except Exception:
        logger.exception("Error al generar sugerencias semanales de recompra")


async def weekly_recompra_scheduler() -> None:
    """Job semanal en proceso: genera sugerencias de recompra cada 7 d?as."""
    # Espera inicial corta para no competir con el arranque del servicio.
    await asyncio.sleep(30)
    while True:
        await _run_once()
        await asyncio.sleep(INTERVAL_SECONDS)
