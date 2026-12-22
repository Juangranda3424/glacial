from supabase import Client
from src.config.config import config
from src.dtos.abc_rotation import ABCRotationResultDTO, ABCProductDTO


async def calculate_abc_rotation(fecha_inicio: str, fecha_fin: str) -> ABCRotationResultDTO:
    """
    Calcula la rotación ABC de productos basado en las ventas en el periodo.
    Regla ABC:
    - Clase A: ~80% de las ventas (productos de alta rotación)
    - Clase B: ~15% de las ventas (rotación media)
    - Clase C: ~5% de las ventas (baja rotación)
    """
    supabase: Client = config.supabase

    # Obtener todos los productos activos
    productos_response = supabase.table('PRODUCTO').select('ID_PRODUCTO, CODIGO_SKU, NOMBRE').eq('ESTADO', True).execute()

    if not productos_response.data:
        return ABCRotationResultDTO(
            periodo_inicio=fecha_inicio,
            periodo_fin=fecha_fin,
            total_unidades_vendidas=0,
            productos=[],
            resumen={'A': 0, 'B': 0, 'C': 0}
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
    for prod in productos:
        unidades = ventas_por_producto[prod['ID_PRODUCTO']]
        productos_con_ventas.append({
            'id_producto': prod['ID_PRODUCTO'],
            'codigo_sku': prod['CODIGO_SKU'],
            'nombre': prod['NOMBRE'],
            'unidades_vendidas': unidades
        })

    # Ordenar por unidades vendidas (descendente)
    productos_con_ventas.sort(key=lambda x: x['unidades_vendidas'], reverse=True)

    total_unidades = sum(p['unidades_vendidas'] for p in productos_con_ventas)

    if total_unidades == 0:
        return ABCRotationResultDTO(
            periodo_inicio=fecha_inicio,
            periodo_fin=fecha_fin,
            total_unidades_vendidas=0,
            productos=[],
            resumen={'A': 0, 'B': 0, 'C': 0}
        )

    # Calcular clasificación ABC
    acumulado = 0
    productos_con_clasificacion = []

    for prod in productos_con_ventas:
        unidades = prod['unidades_vendidas']
        participacion = (unidades / total_unidades) * 100 if total_unidades > 0 else 0
        acumulado += participacion

        if acumulado <= 80:
            clasificacion = 'A'
        elif acumulado <= 95:
            clasificacion = 'B'
        else:
            clasificacion = 'C'

        productos_con_clasificacion.append(ABCProductDTO(
            id_producto=prod['id_producto'],
            codigo_sku=prod['codigo_sku'],
            nombre=prod['nombre'],
            unidades_vendidas=unidades,
            participacion_porcentaje=round(participacion, 2),
            clasificacion=clasificacion
        ))

    # Resumen por clase
    resumen = {'A': 0, 'B': 0, 'C': 0}
    for prod in productos_con_clasificacion:
        resumen[prod.clasificacion] += 1

    return ABCRotationResultDTO(
        periodo_inicio=fecha_inicio,
        periodo_fin=fecha_fin,
        total_unidades_vendidas=total_unidades,
        productos=productos_con_clasificacion,
        resumen=resumen
    )
