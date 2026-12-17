from datetime import date, datetime, timedelta
from typing import Optional

from src.config.supabase import supabase
from src.repositories.perfil_consumo_repository import perfil_consumo_repository
from src.repositories.notificacion_repository import notificacion_repository
from src.models.perfil_consumo import PerfilConsumoCreate, PerfilConsumoUpdate
from src.models.notificacion import NotificacionRecompraCreate
from src.models.common import Page
from src.errors.http_error import HttpError


DEFAULT_FC_DIAS = 14.0


class PerfilConsumoService:
    async def get_perfil(self, id: str):
        perfil = await perfil_consumo_repository.get_by_id(id)
        if not perfil:
            raise HttpError(404, "Perfil de consumo no encontrado")
        return perfil

    async def get_perfil_by_usuario(self, id_usuario: str):
        perfil = await perfil_consumo_repository.get_by_usuario(str(id_usuario))
        if not perfil:
            raise HttpError(404, "Perfil de consumo no encontrado para este usuario")
        return perfil

    async def list_perfiles(self, page: int = 1, limit: int = 20) -> Page:
        return await perfil_consumo_repository.list(page=page, limit=limit)

    async def create_perfil(self, input: PerfilConsumoCreate):
        existing = await perfil_consumo_repository.get_by_usuario(str(input.id_usuario))
        if existing:
            raise HttpError(409, "Ya existe un perfil de consumo para este usuario")
        return await perfil_consumo_repository.create(input)

    async def update_perfil(self, id: str, changes: PerfilConsumoUpdate):
        await self.get_perfil(id)
        return await perfil_consumo_repository.update(id, changes)

    async def update_perfil_by_usuario(self, id_usuario: str, changes: PerfilConsumoUpdate):
        existing = await perfil_consumo_repository.get_by_usuario(id_usuario)
        if not existing:
            raise HttpError(404, "Perfil de consumo no encontrado para este usuario")
        return await perfil_consumo_repository.update_by_usuario(id_usuario, changes)

    async def delete_perfil(self, id: str):
        await self.get_perfil(id)
        await perfil_consumo_repository.delete(id)

    def _parse_fecha(self, value) -> Optional[date]:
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

    async def _listar_clientes_activos(self) -> list[dict]:
        rol_result = supabase.table('rol').select('id_rol').eq('nombre', 'CLIENTE').limit(1).execute()
        if not rol_result.data:
            return []
        rol_id = rol_result.data[0]['id_rol']

        ur_result = supabase.table('usuariorol').select('id_usuario').eq('id_rol', rol_id).eq('estado', True).execute()
        user_ids = [row['id_usuario'] for row in (ur_result.data or [])]
        if not user_ids:
            return []

        usuarios_result = supabase.table('usuario').select('id_usuario, username, estado, id_persona').in_('id_usuario', user_ids).eq('estado', True).execute()
        usuarios = usuarios_result.data or []

        persona_ids = [u['id_persona'] for u in usuarios if u.get('id_persona')]
        personas_map = {}
        if persona_ids:
            personas_result = supabase.table('persona').select('id_persona, nombres, apellidos, correo').in_('id_persona', persona_ids).execute()
            for p in (personas_result.data or []):
                personas_map[p['id_persona']] = p

        clientes = []
        for u in usuarios:
            persona = personas_map.get(u.get('id_persona'), {})
            nombre = f"{persona.get('nombres', '')} {persona.get('apellidos', '')}".strip() or u.get('username', '')
            clientes.append({
                'id_usuario': u['id_usuario'],
                'nombre': nombre,
                'correo': persona.get('correo'),
            })
        return clientes

    async def _obtener_gerentes_activos(self) -> list[str]:
        rol_result = supabase.table('rol').select('id_rol').eq('nombre', 'ADMIN').limit(1).execute()
        if not rol_result.data:
            return []
        rol_id = rol_result.data[0]['id_rol']
        ur_result = supabase.table('usuariorol').select('id_usuario').eq('id_rol', rol_id).eq('estado', True).execute()
        gerentes = []
        for row in (ur_result.data or []):
            uid = row['id_usuario']
            u = supabase.table('usuario').select('id_usuario, estado').eq('id_usuario', uid).limit(1).execute()
            if u.data and u.data[0].get('estado'):
                gerentes.append(uid)
        return gerentes

    async def _obtener_vendedor_asignado(self, id_cliente: str) -> Optional[str]:
        result = (
            supabase.table('pedido')
            .select('id_usuario_vendedor, fecha_pedido')
            .eq('id_usuario_cliente', id_cliente)
            .not_.is_('id_usuario_vendedor', 'null')
            .order('fecha_pedido', desc=True)
            .limit(1)
            .execute()
        )
        if result.data:
            return result.data[0].get('id_usuario_vendedor')
        return None

    async def generar_sugerencias_semanales(self) -> dict:
        hoy = date.today()
        clientes = await self._listar_clientes_activos()
        gerentes = await self._obtener_gerentes_activos()

        procesados = 0
        sugerencias = []
        notificaciones_creadas = 0

        for cliente in clientes:
            id_cliente = cliente['id_usuario']
            pedidos_result = (
                supabase.table('pedido')
                .select('id_pedido, fecha_pedido, estado_pedido')
                .eq('id_usuario_cliente', id_cliente)
                .neq('estado_pedido', 'cancelado')
                .order('fecha_pedido', desc=False)
                .execute()
            )
            pedidos = pedidos_result.data or []
            if not pedidos:
                continue

            fechas = []
            for p in pedidos:
                f = self._parse_fecha(p.get('fecha_pedido'))
                if f:
                    fechas.append(f)
            fechas = sorted(set(fechas))
            if not fechas:
                continue

            ultima_compra = fechas[-1]
            if len(fechas) == 1:
                fc = DEFAULT_FC_DIAS
            else:
                diferencias = [(fechas[i] - fechas[i - 1]).days for i in range(1, len(fechas))]
                diferencias = [d for d in diferencias if d > 0]
                fc = (sum(diferencias) / len(diferencias)) if diferencias else DEFAULT_FC_DIAS

            fc = round(float(fc), 2)
            fea = ultima_compra + timedelta(days=round(fc))

            existing = await perfil_consumo_repository.get_by_usuario(id_cliente)
            payload = {
                'frecuencia_dias_fc': fc,
                'consumo_semanal_ce': None,
                'fecha_ultima_compra': ultima_compra.isoformat(),
                'fecha_estimada_agotamiento': fea.isoformat(),
            }
            if existing:
                await perfil_consumo_repository.update_by_usuario(id_cliente, PerfilConsumoUpdate(**payload))
            else:
                await perfil_consumo_repository.create(PerfilConsumoCreate(id_usuario=id_cliente, **payload))

            procesados += 1

            dias_para_agotarse = (fea - hoy).days
            if dias_para_agotarse > 7:
                continue

            vendedor_id = await self._obtener_vendedor_asignado(id_cliente)
            destinatarios = []
            tipo_destinatario = 'VENDEDOR'
            if vendedor_id:
                destinatarios = [vendedor_id]
            else:
                destinatarios = gerentes
                tipo_destinatario = 'GERENTE'

            nombre = cliente.get('nombre') or id_cliente
            mensaje = (
                f"Sugerencia de recompra: {nombre} compra cada {fc:.0f} d?as. "
                f"?ltima compra: {ultima_compra.isoformat()}. "
                f"Fecha estimada de agotamiento: {fea.isoformat()}."
            )
            if dias_para_agotarse < 0:
                mensaje += f" (vencida hace {abs(dias_para_agotarse)} d?as)"
            else:
                mensaje += f" (en {dias_para_agotarse} d?as)"

            for destinatario_id in destinatarios:
                await notificacion_repository.create(NotificacionRecompraCreate(
                    id_usuario=destinatario_id,
                    tipo_destinatario=tipo_destinatario,
                    mensaje=mensaje,
                    estado_envio='PENDIENTE',
                ))
                notificaciones_creadas += 1

            sugerencias.append({
                'id_usuario': id_cliente,
                'cliente': nombre,
                'frecuencia_dias_fc': fc,
                'fecha_ultima_compra': ultima_compra.isoformat(),
                'fecha_estimada_agotamiento': fea.isoformat(),
                'dias_para_agotarse': dias_para_agotarse,
                'destinatario_tipo': tipo_destinatario,
                'destinatario_id': vendedor_id or (gerentes[0] if gerentes else None),
            })

        return {
            'fecha_ejecucion': hoy.isoformat(),
            'clientes_procesados': procesados,
            'sugerencias_generadas': len(sugerencias),
            'notificaciones_creadas': notificaciones_creadas,
            'sugerencias': sugerencias,
        }


perfil_consumo_service = PerfilConsumoService()
