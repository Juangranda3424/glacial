from supabase import Client
from src.config.config import config
from src.dtos.abc_classification import ABCClassificationResultDTO


async def update_abc_classification(fecha_inicio: str, fecha_fin: str) -> ABCClassificationResultDTO:
    """
    Calcula y actualiza la clasificación ABC de todos los productos
    basado en las ventas en el periodo.
    - Productos con ventas: clasificados A/B/C según participación
    - Productos sin ventas: marcados como "para revisión" (clasificación = NULL)
    """
    supabase: Client = config.supabase

    # Obtener todos los productos activos
    productos_response = supabase.table('PRODUCTO').select('ID_PRODUCTO, CODIGO_SKU, NOMBRE').eq('ESTADO', True).execute()

    if not productos_response.data:
        return ABCClassificationResultDTO(
            periodo_inicio=fecha_inicio,
            periodo_fin=fecha_fin,
            productos_actualizados=0,
            productos_para_revision=0,
            resumen={'A': 0, 'B': 0, 'C': 0, 'SIN_VENTAS': 0}
        )

    productos = productos_response.data

    # Obtener detalles de pedidos en el periodo
    detalles_response = supabase.table('DETALLEPEDIDO').select(
        'ID_PRODUCTO, CANTIDAD, PEDIDO(FECHA_PEDIDO, ESTADO_PEDIDO)'
    ).gte('PEDIDO(FECHA_PEDIDO)', fecha_inicio).lte('PEDIDO(FECHA_PEDIDO)', fecha_fin).execute()

    ventas_por_producto = {p['ID_PRODUCTO']: 0 for p in productos}

    if detalles_response.data:
        for detalle in detalles_response.data:
            pedido = detalle.get('PEDIDO', {})
            estado = pedido.get('ESTADO_PEDIDO', '')
            if estado in ('CONFIRMADO', 'DESPACHADO', 'ENTREGADO'):
                id_producto = detalle['ID_PRODUCTO']
                cantidad = detalle['CANTIDAD']
                if id_producto in ventas_por_producto:
                    ventas_por_producto[id_producto] += cantidad

    # Construir lista de productos con ventas
    productos_con_ventas = []
    productos_sin_ventas = []

    for prod in productos:
        unidades = ventas_por_producto[prod['ID_PRODUCTO']]
        if unidades > 0:
            productos_con_ventas.append({
                'id_producto': prod['ID_PRODUCTO'],
                'unidades_vendidas': unidades
            })
        else:
            productos_sin_ventas.append(prod['ID_PRODUCTO'])

    # Ordenar por unidades vendidas (descendente)
    productos_con_ventas.sort(key=lambda x: x['unidades_vendidas'], reverse=True)

    total_unidades = sum(p['unidades_vendidas'] for p in productos_con_ventas)

    # Calcular clasificación ABC y actualizar productos
    productos_actualizados = 0
    resumen = {'A': 0, 'B': 0, 'C': 0, 'SIN_VENTAS': 0}

    if total_unidades > 0:
        acumulado = 0
        for prod in productos_con_ventas:
            unidades = prod['unidades_vendidas']
            participacion = (unidades / total_unidades) * 100
            acumulado += participacion

            if acumulado <= 80:
                clasificacion = 'A'
                resumen['A'] += 1
            elif acumulado <= 95:
                clasificacion = 'B'
                resumen['B'] += 1
            else:
                clasificacion = 'C'
                resumen['C'] += 1

            # Actualizar clasificación en BD
            supabase.table('PRODUCTO').update({
                'CLASIFICACION_ABC': clasificacion
            }).eq('ID_PRODUCTO', prod['id_producto']).execute()
            productos_actualizados += 1

    # Productos sin ventas: marcar como NULL (para revisión)
    for id_producto in productos_sin_ventas:
        supabase.table('PRODUCTO').update({
            'CLASIFICACION_ABC': None
        }).eq('ID_PRODUCTO', id_producto).execute()
        productos_actualizados += 1
        resumen['SIN_VENTAS'] += 1

    return ABCClassificationResultDTO(
        periodo_inicio=fecha_inicio,
        periodo_fin=fecha_fin,
        productos_actualizados=productos_actualizados,
        productos_para_revision=resumen['SIN_VENTAS'],
        resumen=resumen
    )
