import logging
from dataclasses import dataclass

logger = logging.getLogger("glacial.email")


class EmailBounceError(Exception):
    """El correo fue rechazado de forma permanente (rebote)."""


class EmailTemporaryError(Exception):
    """Fallo transitorio del proveedor, susceptible de reintento."""


@dataclass(frozen=True)
class EmailMessage:
    to: str
    subject: str
    body: str


# Permite probar los reintentos sin depender de un proveedor externo.
_TEMPORARY_FAILURES: dict[str, int] = {}


async def send_email(message: EmailMessage) -> None:
    """Punto de integración con el proveedor de correo.

    En este entorno el envío se registra en log. Los dominios de prueba
    `rebote.test` y `temporal.test` simulan rebote y fallo transitorio.
    """
    logger.info(
        "[glacial][email] Para=%s Asunto=%s",
        message.to,
        message.subject,
    )

    destino = message.to.lower()
    if destino.endswith("@rebote.test"):
        raise EmailBounceError(f"Correo rebotado: {message.to}")

    if destino.endswith("@temporal.test"):
        fallos = _TEMPORARY_FAILURES.get(destino, 0)
        _TEMPORARY_FAILURES[destino] = fallos + 1
        if fallos < 2:
            raise EmailTemporaryError(f"Fallo temporal al enviar a {message.to}")
