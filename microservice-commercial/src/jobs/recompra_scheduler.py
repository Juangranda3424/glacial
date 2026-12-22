import asyncio
import logging
from datetime import datetime, timedelta

from src.services.perfil_consumo_service import perfil_consumo_service
from src.services.recordatorio_service import recordatorio_service

logger = logging.getLogger("glacial.recompra_scheduler")

# Ejecución semanal: cada 7 días.
INTERVAL_SECONDS = 7 * 24 * 60 * 60
# Recordatorios al cliente: una vez al día.
DIARIO_SECONDS = 24 * 60 * 60


async def _run_sugerencias() -> None:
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


async def _run_recordatorios() -> None:
    try:
        result = await recordatorio_service.enviar_recordatorios()
        logger.info("Recordatorios enviados: %s", result)
    except Exception:
        logger.exception("Error al enviar recordatorios diarios de recompra")


async def weekly_recompra_scheduler() -> None:
    """Job semanal en proceso: genera sugerencias de recompra cada 7 días."""
    # Espera inicial corta para no competir con el arranque del servicio.
    await asyncio.sleep(30)
    while True:
        await _run_sugerencias()
        await asyncio.sleep(INTERVAL_SECONDS)


async def daily_recordatorio_scheduler() -> None:
    """Job diario: avisa al cliente cuando su FEA está a 3 días o menos."""
    await asyncio.sleep(45)
    while True:
        await _run_recordatorios()
        await asyncio.sleep(DIARIO_SECONDS)
