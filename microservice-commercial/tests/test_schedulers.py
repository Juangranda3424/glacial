import asyncio
from unittest.mock import AsyncMock

import pytest

import src.jobs.abc_scheduler as abc_jobs
import src.jobs.recompra_scheduler as recompra_jobs


def detener_tras(*cantidades):
    """Devuelve un sleep que cancela la tarea tras las esperas indicadas."""
    sleeps = []
    objetivo = sum(cantidades)

    async def sleep(seconds):
        sleeps.append(seconds)
        if len(sleeps) == objetivo:
            raise asyncio.CancelledError

    return sleep, sleeps


async def test_run_abc_classification_ok(monkeypatch):
    service = AsyncMock(return_value={
        "productos_actualizados": 3,
        "productos_para_revision": 1,
        "resumen": {"A": 1},
    })
    monkeypatch.setattr(abc_jobs, "update_abc_classification", service)

    await abc_jobs._run_abc_classification()

    service.assert_awaited_once()
    inicio, fin = service.await_args.args
    assert (date_from(fin) - date_from(inicio)).days == 30


def date_from(value):
    from datetime import date
    return date.fromisoformat(value)


async def test_run_abc_classification_maneja_error(monkeypatch):
    monkeypatch.setattr(
        abc_jobs,
        "update_abc_classification",
        AsyncMock(side_effect=RuntimeError("boom")),
    )

    await abc_jobs._run_abc_classification()


async def test_weekly_abc_scheduler(monkeypatch):
    sleep, sleeps = detener_tras(1, 1)
    run = AsyncMock()
    monkeypatch.setattr(abc_jobs.asyncio, "sleep", sleep)
    monkeypatch.setattr(abc_jobs, "_run_abc_classification", run)

    with pytest.raises(asyncio.CancelledError):
        await abc_jobs.weekly_abc_scheduler()

    assert sleeps == [60, abc_jobs.INTERVAL_SECONDS]
    run.assert_awaited_once()


async def test_run_sugerencias_ok(monkeypatch):
    service = AsyncMock(return_value={
        "clientes_procesados": 4,
        "sugerencias_generadas": 2,
        "notificaciones_creadas": 1,
    })
    monkeypatch.setattr(recompra_jobs.perfil_consumo_service, "generar_sugerencias_semanales", service)

    await recompra_jobs._run_sugerencias()

    service.assert_awaited_once()


async def test_run_sugerencias_maneja_error(monkeypatch):
    monkeypatch.setattr(
        recompra_jobs.perfil_consumo_service,
        "generar_sugerencias_semanales",
        AsyncMock(side_effect=RuntimeError("boom")),
    )

    await recompra_jobs._run_sugerencias()


async def test_run_recordatorios_ok(monkeypatch):
    service = AsyncMock(return_value={"enviados": 2})
    monkeypatch.setattr(recompra_jobs.recordatorio_service, "enviar_recordatorios", service)

    await recompra_jobs._run_recordatorios()

    service.assert_awaited_once()


async def test_run_recordatorios_maneja_error(monkeypatch):
    monkeypatch.setattr(
        recompra_jobs.recordatorio_service,
        "enviar_recordatorios",
        AsyncMock(side_effect=RuntimeError("boom")),
    )

    await recompra_jobs._run_recordatorios()


async def test_weekly_recompra_scheduler(monkeypatch):
    sleep, sleeps = detener_tras(1, 1)
    run = AsyncMock()
    monkeypatch.setattr(recompra_jobs.asyncio, "sleep", sleep)
    monkeypatch.setattr(recompra_jobs, "_run_sugerencias", run)

    with pytest.raises(asyncio.CancelledError):
        await recompra_jobs.weekly_recompra_scheduler()

    assert sleeps == [30, recompra_jobs.INTERVAL_SECONDS]
    run.assert_awaited_once()


async def test_daily_recordatorio_scheduler(monkeypatch):
    sleep, sleeps = detener_tras(1, 1)
    run = AsyncMock()
    monkeypatch.setattr(recompra_jobs.asyncio, "sleep", sleep)
    monkeypatch.setattr(recompra_jobs, "_run_recordatorios", run)

    with pytest.raises(asyncio.CancelledError):
        await recompra_jobs.daily_recordatorio_scheduler()

    assert sleeps == [45, recompra_jobs.DIARIO_SECONDS]
    run.assert_awaited_once()
