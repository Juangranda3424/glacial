-- Verificación de rendimiento del kardex (objetivo: < 1 s).
-- Ejecutar en el editor SQL de Supabase después de aplicar Glacial.sql
-- y cargar datos de prueba en public.movimientoinventario.
--
-- La consulta replica los filtros del endpoint:
--   GET /api/movements?q=paleta&desde=...&hasta=...&tipo=ENTRADA
-- Los índices que la soportan son IDX_MOVIMIENTO_FECHA e
-- IDX_MOVIMIENTO_PRODUCTO_FECHA (creados en Glacial.sql).

explain (analyze, buffers)
select mi.id_movimiento,
       mi.fecha_movimiento,
       mi.tipo_movimiento,
       mi.cantidad,
       mi.stock_resultante,
       mi.observacion,
       p.codigo_sku,
       p.nombre as producto,
       u.username as bodeguero
  from public.movimientoinventario mi
  join public.producto p on p.id_producto = mi.id_producto
  left join public.usuario u on u.id_usuario = mi.id_usuario_bodeguero
 where mi.fecha_movimiento >= current_date - interval '30 days'
   and mi.tipo_movimiento = 'ENTRADA'
   and (p.nombre ilike '%paleta%' or p.codigo_sku ilike '%paleta%')
 order by mi.fecha_movimiento desc
 limit 100;
