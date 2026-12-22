import pytest

from src.services.email_service import (
    EmailBounceError,
    EmailMessage,
    EmailTemporaryError,
    _TEMPORARY_FAILURES,
    send_email,
)


async def test_send_email_ok(caplog):
    _TEMPORARY_FAILURES.clear()
    msg = EmailMessage(to="user@example.com", subject="Hola", body="Cuerpo")
    await send_email(msg)  # no lanza


async def test_send_email_rebote():
    _TEMPORARY_FAILURES.clear()
    msg = EmailMessage(to="user@rebote.test", subject="Hola", body="Cuerpo")
    with pytest.raises(EmailBounceError):
        await send_email(msg)


async def test_send_email_temporal_falla_y_luego_ok(monkeypatch):
    _TEMPORARY_FAILURES.clear()
    msg = EmailMessage(to="user@temporal.test", subject="Hola", body="Cuerpo")

    with pytest.raises(EmailTemporaryError):
        await send_email(msg)  # intento 1
    with pytest.raises(EmailTemporaryError):
        await send_email(msg)  # intento 2
    # tercer intento ya no falla
    await send_email(msg)

    # limpieza por si otros tests lo usan
    _TEMPORARY_FAILURES.clear()
