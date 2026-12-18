import asyncio
import logging
from datetime import datetime, timedelta

from src.services.abc_classification_service import update_abc_classification

logger = logging.getLogger("glacial.abc_scheduler")

# Ejecución semanal: cada 7 días.
INTERVAL_SECONDS = 7 * 24 * 60 * 60


async def _run_abc_classification() -> None:
    try:
        # Calcular periodo: últimos 30 días
        fecha_fin = datetime.now()
        fecha_inicio = fecha_fin - timedelta(days=30)

        fecha_inicio_str = fecha_inicio.strftime('%Y-%m-%d')
        fecha_fin_str = fecha_fin.strftime('%Y-%m-%d')

        result = await update_abc_classification(fecha_inicio_str, fecha_fin_str)
        logger.info(
            "Clasificación ABC actualizada: periodo=%s/%s productos=%s para_revision=%s resumen=%s",
            fecha_inicio_str,
            fecha_fin_str,
            result.get("productos_actualizados"),
            result.get("productos_para_revision"),
            result.get("resumen"),
        )
    except Exception:
        logger.exception("Error al actualizar clasificación ABC automática")


async def weekly_abc_scheduler() -> None:
    """Job semanal: actualiza la clasificación ABC de productos según ventas en el periodo."""
    # Espera inicial para no competir con el arranque del servicio.
    await asyncio.sleep(60)
    while True:
        await _run_abc_classification()
        await asyncio.sleep(INTERVAL_SECONDS)
