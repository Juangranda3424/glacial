import asyncio
import logging
from datetime import date, datetime, timedelta

from src.config.config import config
from src.config.supabase import supabase
from src.models.notificacion import NotificacionRecompraCreate
from src.repositories.notificacion_repository import notificacion_repository
from src.services.email_service import EmailBounceError, EmailMessage, send_email

logger = logging.getLogger("glacial.recordatorio")

# El recordatorio se envía cuando hoy >= FEA - 3 días.
DIAS_ANTICIPACION = 3
MAX_INTENTOS = 3


class RecordatorioService:
    def _parse_fecha(self, value):
        if value is None:
            return None
        if isinstance(value, datetime):
            return value.date()
        if isinstance(value, date):
            return value
        try:
            return datetime.fromisoformat(str(value).replace('Z', '+00:00')).date()
        except Exception:
            return None

    async def _perfiles_proximos(self, hoy: date) -> list[tuple[dict, date]]:
        result = (
            supabase.table('perfilconsumocliente')
            .select('*')
            .not_.is_('fecha_estimada_agotamiento', 'null')
            .execute()
        )
        proximos = []
        for perfil in result.data or []:
            fea = self._parse_fecha(perfil.get('fecha_estimada_agotamiento'))
            if fea and hoy >= fea - timedelta(days=DIAS_ANTICIPACION):
                proximos.append((perfil, fea))
        return proximos

    async def _correo_cliente(self, id_usuario: str):
        usuario = (
            supabase.table('usuario')
            .select('id_persona, estado')
            .eq('id_usuario', id_usuario)
            .limit(1)
            .execute()
        )
        if not usuario.data or not usuario.data[0].get('estado'):
            return None
        id_persona = usuario.data[0].get('id_persona')
        if not id_persona:
            return None
        persona = (
            supabase.table('persona')
            .select('correo')
            .eq('id_persona', id_persona)
            .limit(1)
            .execute()
        )
        if not persona.data:
            return None
        return persona.data[0].get('correo')

    async def _productos_recurrentes(self, id_usuario: str) -> list[dict]:
        pedidos = (
            supabase.table('pedido')
            .select('id_pedido')
            .eq('id_usuario_cliente', id_usuario)
            .neq('estado_pedido', 'cancelado')
            .order('fecha_pedido', desc=True)
            .limit(10)
            .execute()
        )
        ids = [p['id_pedido'] for p in (pedidos.data or [])]
        if not ids:
            return []

        detalles = (
            supabase.table('detallepedido')
            .select('id_producto, cantidad, producto(nombre, codigo_sku)')
            .in_('id_pedido', ids)
            .execute()
        )
        resumen: dict[str, dict] = {}
        for detalle in detalles.data or []:
            producto = detalle.get('producto') or {}
            clave = str(detalle['id_producto'])
            item = resumen.setdefault(clave, {
                'nombre': producto.get('nombre') or clave,
                'sku': producto.get('codigo_sku'),
                'cantidad': 0,
                'compras': 0,
            })
            item['cantidad'] += int(detalle.get('cantidad') or 0)
            item['compras'] += 1

        return sorted(resumen.values(), key=lambda x: (-x['compras'], -x['cantidad']))[:5]

    def _carrito_url(self, productos: list[dict]) -> str:
        base = (config.frontend_url or '').rstrip('/')
        skus = ','.join(str(p['sku']) for p in productos if p.get('sku'))
        return f'{base}/catalogo' + (f'?sugerido={skus}' if skus else '')

    def _mensaje(self, id_usuario: str, fea: date, productos: list[dict], url: str) -> str:
        lineas = [
            f'Hola, tu stock estimado se agota el {fea.isoformat()}.',
            'Para reponer a tiempo, te sugerimos tu pedido habitual.',
        ]
        if productos:
            resumen = ', '.join(
                f"{p['nombre']} (x{p['cantidad']})" for p in productos
            )
            lineas.append(f'Productos recurrentes: {resumen}.')
        lineas.append(f'Arma tu carrito sugerido aquí: {url}')
        lineas.append(f'(Cliente: {id_usuario})')
        return '\n'.join(lineas)

    async def _enviar_con_reintentos(self, mensaje: EmailMessage) -> tuple[str, int, str | None]:
        """Los rebotes no se reintentan; fallos temporales se reintentan hasta 3 veces."""
        for intento in range(1, MAX_INTENTOS + 1):
            try:
                await send_email(mensaje)
                return 'ENVIADO', intento, None
            except EmailBounceError as exc:
                return 'REBOTADO', intento, str(exc)
            except Exception as exc:
                if intento == MAX_INTENTOS:
                    return 'FALLIDO', intento, str(exc)
                await asyncio.sleep(0.2 * intento)
        return 'FALLIDO', MAX_INTENTOS, None

    async def enviar_recordatorios(self) -> dict:
        hoy = date.today()
        proximos = await self._perfiles_proximos(hoy)

        cola: asyncio.Queue = asyncio.Queue()
        encolados = 0
        for perfil, fea in proximos:
            id_usuario = str(perfil.get('id_usuario'))
            correo = await self._correo_cliente(id_usuario)
            if not correo:
                continue

            productos = await self._productos_recurrentes(id_usuario)
            mensaje = EmailMessage(
                to=correo,
                subject='Recordatorio de recompra - GLACIAL',
                body=self._mensaje(id_usuario, fea, productos, self._carrito_url(productos)),
            )
            notificacion = await notificacion_repository.create(NotificacionRecompraCreate(
                id_usuario=id_usuario,
                tipo_destinatario='CLIENTE',
                mensaje=mensaje.body,
                estado_envio='PENDIENTE',
            ))
            await cola.put((str(notificacion.id_notificacion), mensaje))
            encolados += 1

        enviados = rebotados = fallidos = 0
        while not cola.empty():
            id_notificacion, mensaje = await cola.get()
            try:
                estado, intentos, error = await self._enviar_con_reintentos(mensaje)
                await notificacion_repository.registrar_resultado(
                    id_notificacion, estado, intentos, error
                )
                if estado == 'ENVIADO':
                    enviados += 1
                elif estado == 'REBOTADO':
                    rebotados += 1
                else:
                    fallidos += 1
            except Exception:
                logger.exception('Error al procesar un recordatorio de la cola')
                fallidos += 1
            finally:
                cola.task_done()

        resultado = {
            'fecha_ejecucion': hoy.isoformat(),
            'clientes_proximos': len(proximos),
            'encolados': encolados,
            'enviados': enviados,
            'rebotados': rebotados,
            'fallidos': fallidos,
        }
        logger.info('Recordatorios de recompra: %s', resultado)
        return resultado


recordatorio_service = RecordatorioService()
