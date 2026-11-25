/*==============================================================*/
/* DBMS:          PostgreSQL (14+)                              */
/* Script:        BibliotecaDigital / Inventario y Ventas       */
/*==============================================================*/

-- Limpieza segura (no falla si la base de datos está vacía)
drop table if exists USUARIOROL cascade;
drop table if exists SOLICITUDREABASTECIMIENTO cascade;
drop table if exists ALERTASTOCKCRITICO cascade;
drop table if exists MOVIMIENTOINVENTARIO cascade;
drop table if exists DETALLEPEDIDO cascade;
drop table if exists PEDIDO cascade;
drop table if exists NOTIFICACIONRECOMPRA cascade;
drop table if exists PERFILCONSUMOCLIENTE cascade;
drop table if exists AUDITLOG cascade;
drop table if exists PRODUCTO cascade;
drop table if exists CATEGORIA cascade;
drop table if exists PROVEEDOR cascade;
drop table if exists USUARIO cascade;
drop table if exists ROL cascade;
drop table if exists PERSONA cascade;

/*==============================================================*/
/* Table: PERSONA (Faltaba en el script original)               */
/*==============================================================*/
create table PERSONA (
   ID_PERSONA           UUID                 not null,
   IDENTIFICACION       VARCHAR(20)          not null,
   NOMBRES              VARCHAR(100)         not null,
   APELLIDOS            VARCHAR(100)         not null,
   CORREO               VARCHAR(100)         null,
   TELEFONO             VARCHAR(20)          null,
   DIRECCION            VARCHAR(200)         null,
   ESTADO               BOOLEAN              not null default true,
   constraint PK_PERSONA primary key (ID_PERSONA),
   constraint UQ_PERSONA_IDENTIFICACION unique (IDENTIFICACION)
);

comment on table PERSONA is 'Modulo de Seguridad y Usuarios';

/*==============================================================*/
/* Table: ROL                                                   */
/*==============================================================*/
create table ROL (
   ID_ROL               UUID                 not null,
   NOMBRE               VARCHAR(100)         not null,
   DESCRIPCION          VARCHAR(200)         null,
   ESTADO               BOOLEAN              not null default true,
   constraint PK_ROL primary key (ID_ROL),
   constraint UQ_ROL_NOMBRE unique (NOMBRE)
);

comment on table ROL is 'Modulo de Seguridad y Usuarios';

/*==============================================================*/
/* Table: USUARIO                                               */
/*==============================================================*/
create table USUARIO (
   ID_USUARIO           UUID                 not null,
   ID_PERSONA           UUID                 not null,
   USERNAME             VARCHAR(50)          not null,
   PASSWORD_HASH        VARCHAR(255)         not null,
   ESTADO               BOOLEAN              not null default true,
   FECHA_CREACION       TIMESTAMP            not null default current_timestamp,
   constraint PK_USUARIO primary key (ID_USUARIO),
   constraint UQ_USUARIO_USERNAME unique (USERNAME)
);

comment on table USUARIO is 'Modulo de Seguridad y Usuarios';
create index IDX_USUARIO_PERSONA_FK on USUARIO (ID_PERSONA);

/*==============================================================*/
/* Table: USUARIOROL                                            */
/*==============================================================*/
create table USUARIOROL (
   ID_USUARIO_ROL       UUID                 not null,
   ID_USUARIO           UUID                 not null,
   ID_ROL               UUID                 not null,
   FECHA_ASIGNACION     TIMESTAMP            not null default current_timestamp,
   ESTADO               BOOLEAN              not null default true,
   constraint PK_USUARIOROL primary key (ID_USUARIO_ROL),
   constraint UQ_USUARIO_ROL unique (ID_USUARIO, ID_ROL)
);

comment on table USUARIOROL is 'Modulo de Seguridad y Usuarios';
create index IDX_USUARIOROL_USUARIO_FK on USUARIOROL (ID_USUARIO);
create index IDX_USUARIOROL_ROL_FK on USUARIOROL (ID_ROL);

/*==============================================================*/
/* Table: AUDITLOG                                              */
/*==============================================================*/
create table AUDITLOG (
   ID_AUDIT             UUID                 not null,
   ID_USUARIO           UUID                 not null,
   ENTIDAD_AFECTADA     VARCHAR(50)          null,
   ACCION               VARCHAR(50)          null,
   VALOR_ANTERIOR       TEXT                 null,
   VALOR_NUEVO          TEXT                 null,
   IP_ORIGEN            VARCHAR(45)          null,
   FECHA_HORA           TIMESTAMP            not null default current_timestamp,
   constraint PK_AUDITLOG primary key (ID_AUDIT)
);

comment on table AUDITLOG is 'Modulo de Seguridad y Usuarios';
create index IDX_AUDITLOG_USUARIO_FK on AUDITLOG (ID_USUARIO);

/*==============================================================*/
/* Table: CATEGORIA                                             */
/*==============================================================*/
create table CATEGORIA (
   ID_CATEGORIA         UUID                 not null,
   NOMBRE               VARCHAR(100)         not null,
   DESCRIPCION          VARCHAR(200)         null,
   ESTADO               BOOLEAN              not null default true,
   constraint PK_CATEGORIA primary key (ID_CATEGORIA)
);

comment on table CATEGORIA is 'Modulo de Inventario y 3D/RA';

/*==============================================================*/
/* Table: PRODUCTO                                              */
/*==============================================================*/
create table PRODUCTO (
   ID_PRODUCTO          UUID                 not null,
   ID_CATEGORIA         UUID                 not null,
   CODIGO_SKU           VARCHAR(30)          not null,
   NOMBRE               VARCHAR(100)         not null,
   PRECIO_UNITARIO      DECIMAL(10,2)        not null,
   STOCK_ACTUAL         INTEGER              not null default 0,
   PUNTO_REORDEN        INTEGER              not null default 0,
   CLASIFICACION_ABC    VARCHAR(1)           null,
   URL_MODELO_3D        VARCHAR(255)         null,
   ESTADO               BOOLEAN              not null default true,
   constraint PK_PRODUCTO primary key (ID_PRODUCTO),
   constraint UQ_PRODUCTO_SKU unique (CODIGO_SKU)
);

comment on table PRODUCTO is 'Modulo de Inventario y 3D/RA';
create index IDX_PRODUCTO_CATEGORIA_FK on PRODUCTO (ID_CATEGORIA);

/*==============================================================*/
/* Table: ALERTASTOCKCRITICO                                    */
/*==============================================================*/
create table ALERTASTOCKCRITICO (
   ID_ALERTA_STOCK      UUID                 not null,
   ID_PRODUCTO          UUID                 not null,
   STOCK_DETECTADO      INTEGER              not null,
   ESTADO_ALERTA        VARCHAR(30)          not null,
   FECHA_GENERACION     TIMESTAMP            not null default current_timestamp,
   constraint PK_ALERTASTOCKCRITICO primary key (ID_ALERTA_STOCK)
);

comment on table ALERTASTOCKCRITICO is 'Modulo de Inventario y 3D/RA';
create index IDX_ALERTA_PRODUCTO_FK on ALERTASTOCKCRITICO (ID_PRODUCTO);

/*==============================================================*/
/* Table: MOVIMIENTOINVENTARIO                                  */
/*==============================================================*/
create table MOVIMIENTOINVENTARIO (
   ID_MOVIMIENTO        UUID                 not null,
   ID_PRODUCTO          UUID                 not null,
   ID_USUARIO_BODEGUERO UUID                 not null,
   TIPO_MOVIMIENTO      VARCHAR(20)          not null,
   CANTIDAD             INTEGER              not null,
   STOCK_RESULTANTE     INTEGER              not null,
   OBSERVACION          VARCHAR(200)         null,
   FECHA_MOVIMIENTO     TIMESTAMP            not null default current_timestamp,
   constraint PK_MOVIMIENTOINVENTARIO primary key (ID_MOVIMIENTO)
);

comment on table MOVIMIENTOINVENTARIO is 'Modulo de Inventario y 3D/RA';
create index IDX_MOVIMIENTO_PRODUCTO_FK on MOVIMIENTOINVENTARIO (ID_PRODUCTO);
create index IDX_MOVIMIENTO_USUARIO_FK on MOVIMIENTOINVENTARIO (ID_USUARIO_BODEGUERO);

/*==============================================================*/
/* Table: PROVEEDOR                                             */
/*==============================================================*/
create table PROVEEDOR (
   ID_PROVEEDOR         UUID                 not null,
   ID_PERSONA           UUID                 not null,
   RUC_PROVEEDOR        VARCHAR(20)          not null,
   constraint PK_PROVEEDOR primary key (ID_PROVEEDOR),
   constraint UQ_PROVEEDOR_RUC unique (RUC_PROVEEDOR)
);

comment on table PROVEEDOR is 'Modulo de Inventario y 3D/RA';
create index IDX_PROVEEDOR_PERSONA_FK on PROVEEDOR (ID_PERSONA);

/*==============================================================*/
/* Table: SOLICITUDREABASTECIMIENTO                             */
/*==============================================================*/
create table SOLICITUDREABASTECIMIENTO (
   ID_SOLICITUD         UUID                 not null,
   ID_PROVEEDOR         UUID                 null,
   ID_ALERTA_STOCK      UUID                 not null,
   ID_USUARIO_BODEGUERO UUID                 not null,
   NOMBRE_PROVEEDOR     VARCHAR(100)         null,
   CORREO_PROVEEDOR     VARCHAR(100)         null,
   CANTIDAD_SOLICITADA  INTEGER              not null,
   ESTADO_SOLICITUD     VARCHAR(30)          not null,
   FECHA_ENVIO          TIMESTAMP            not null default current_timestamp,
   constraint PK_SOLICITUDREABASTECIMIENTO primary key (ID_SOLICITUD)
);

comment on table SOLICITUDREABASTECIMIENTO is 'Modulo de Inventario y 3D/RA';
create index IDX_SOLICITUD_PROVEEDOR_FK on SOLICITUDREABASTECIMIENTO (ID_PROVEEDOR);
create index IDX_SOLICITUD_ALERTA_FK on SOLICITUDREABASTECIMIENTO (ID_ALERTA_STOCK);
create index IDX_SOLICITUD_USUARIO_FK on SOLICITUDREABASTECIMIENTO (ID_USUARIO_BODEGUERO);

/*==============================================================*/
/* Table: PERFILCONSUMOCLIENTE                                  */
/*==============================================================*/
create table PERFILCONSUMOCLIENTE (
   ID_PERFIL            UUID                 not null,
   ID_USUARIO           UUID                 not null,
   FRECUENCIA_DIAS_FC   DECIMAL(5,2)         null,
   CONSUMO_SEMANAL_CE   INTEGER              null,
   FECHA_ULTIMA_COMPRA  DATE                 null,
   FECHA_ESTIMADA_AGOTAMIENTO DATE           null,
   constraint PK_PERFILCONSUMOCLIENTE primary key (ID_PERFIL),
   constraint UQ_PERFIL_USUARIO unique (ID_USUARIO)
);

comment on table PERFILCONSUMOCLIENTE is 'Modulo Comercial y Predictivo';

/*==============================================================*/
/* Table: NOTIFICACIONRECOMPRA                                  */
/*==============================================================*/
create table NOTIFICACIONRECOMPRA (
   ID_NOTIFICACION      UUID                 not null,
   ID_USUARIO           UUID                 not null,
   TIPO_DESTINATARIO    VARCHAR(20)          not null,
   MENSAJE              TEXT                 not null,
   ESTADO_ENVIO         VARCHAR(20)          not null,
   FECHA_ENVIO          TIMESTAMP            not null default current_timestamp,
   constraint PK_NOTIFICACIONRECOMPRA primary key (ID_NOTIFICACION)
);

comment on table NOTIFICACIONRECOMPRA is 'Modulo Comercial y Predictivo';
create index IDX_NOTIFICACION_USUARIO_FK on NOTIFICACIONRECOMPRA (ID_USUARIO);

/*==============================================================*/
/* Table: PEDIDO                                                */
/*==============================================================*/
create table PEDIDO (
   ID_PEDIDO            UUID                 not null,
   ID_USUARIO_CLIENTE   UUID                 not null,
   ID_USUARIO_VENDEDOR  UUID                 null,
   ORIGEN_PEDIDO        VARCHAR(30)          null,
   ESTADO_PEDIDO        VARCHAR(30)          not null,
   TOTAL                DECIMAL(10,2)        not null default 0,
   FECHA_PEDIDO         TIMESTAMP            not null default current_timestamp,
   constraint PK_PEDIDO primary key (ID_PEDIDO)
);

comment on table PEDIDO is 'Modulo Comercial y Predictivo';
create index IDX_PEDIDO_CLIENTE_FK on PEDIDO (ID_USUARIO_CLIENTE);
create index IDX_PEDIDO_VENDEDOR_FK on PEDIDO (ID_USUARIO_VENDEDOR);

/*==============================================================*/
/* Table: DETALLEPEDIDO                                         */
/*==============================================================*/
create table DETALLEPEDIDO (
   ID_DETALLE           UUID                 not null,
   ID_PEDIDO            UUID                 not null,
   ID_PRODUCTO          UUID                 not null,
   CANTIDAD             INTEGER              not null,
   PRECIO_UNITARIO      DECIMAL(10,2)        not null,
   SUBTOTAL             DECIMAL(10,2)        not null,
   constraint PK_DETALLEPEDIDO primary key (ID_DETALLE)
);

comment on table DETALLEPEDIDO is 'Modulo Comercial y Predictivo';
create index IDX_DETALLE_PEDIDO_FK on DETALLEPEDIDO (ID_PEDIDO);
create index IDX_DETALLE_PRODUCTO_FK on DETALLEPEDIDO (ID_PRODUCTO);

/*==============================================================*/
/* Foreign Keys                                                 */
/*==============================================================*/
alter table USUARIO
   add constraint FK_USUARIO_PERSONA foreign key (ID_PERSONA)
      references PERSONA (ID_PERSONA)
      on delete restrict on update restrict;

alter table USUARIOROL
   add constraint FK_USUARIOROL_USUARIO foreign key (ID_USUARIO)
      references USUARIO (ID_USUARIO)
      on delete restrict on update restrict;

alter table USUARIOROL
   add constraint FK_USUARIOROL_ROL foreign key (ID_ROL)
      references ROL (ID_ROL)
      on delete restrict on update restrict;

alter table AUDITLOG
   add constraint FK_AUDITLOG_USUARIO foreign key (ID_USUARIO)
      references USUARIO (ID_USUARIO)
      on delete restrict on update restrict;

alter table PRODUCTO
   add constraint FK_PRODUCTO_CATEGORIA foreign key (ID_CATEGORIA)
      references CATEGORIA (ID_CATEGORIA)
      on delete restrict on update restrict;

alter table ALERTASTOCKCRITICO
   add constraint FK_ALERTASTOCK_PRODUCTO foreign key (ID_PRODUCTO)
      references PRODUCTO (ID_PRODUCTO)
      on delete restrict on update restrict;

alter table MOVIMIENTOINVENTARIO
   add constraint FK_MOVIMIENTO_PRODUCTO foreign key (ID_PRODUCTO)
      references PRODUCTO (ID_PRODUCTO)
      on delete restrict on update restrict;

alter table MOVIMIENTOINVENTARIO
   add constraint FK_MOVIMIENTO_USUARIO foreign key (ID_USUARIO_BODEGUERO)
      references USUARIO (ID_USUARIO)
      on delete restrict on update restrict;

alter table PROVEEDOR
   add constraint FK_PROVEEDOR_PERSONA foreign key (ID_PERSONA)
      references PERSONA (ID_PERSONA)
      on delete restrict on update restrict;

alter table SOLICITUDREABASTECIMIENTO
   add constraint FK_SOLICITUD_PROVEEDOR foreign key (ID_PROVEEDOR)
      references PROVEEDOR (ID_PROVEEDOR)
      on delete restrict on update restrict;

alter table SOLICITUDREABASTECIMIENTO
   add constraint FK_SOLICITUD_ALERTA foreign key (ID_ALERTA_STOCK)
      references ALERTASTOCKCRITICO (ID_ALERTA_STOCK)
      on delete restrict on update restrict;

alter table SOLICITUDREABASTECIMIENTO
   add constraint FK_SOLICITUD_USUARIO foreign key (ID_USUARIO_BODEGUERO)
      references USUARIO (ID_USUARIO)
      on delete restrict on update restrict;

alter table PERFILCONSUMOCLIENTE
   add constraint FK_PERFIL_USUARIO foreign key (ID_USUARIO)
      references USUARIO (ID_USUARIO)
      on delete restrict on update restrict;

alter table NOTIFICACIONRECOMPRA
   add constraint FK_NOTIFICACION_USUARIO foreign key (ID_USUARIO)
      references USUARIO (ID_USUARIO)
      on delete restrict on update restrict;

alter table PEDIDO
   add constraint FK_PEDIDO_CLIENTE foreign key (ID_USUARIO_CLIENTE)
      references USUARIO (ID_USUARIO)
      on delete restrict on update restrict;

alter table PEDIDO
   add constraint FK_PEDIDO_VENDEDOR foreign key (ID_USUARIO_VENDEDOR)
      references USUARIO (ID_USUARIO)
      on delete restrict on update restrict;

alter table DETALLEPEDIDO
   add constraint FK_DETALLE_PEDIDO foreign key (ID_PEDIDO)
      references PEDIDO (ID_PEDIDO)
      on delete restrict on update restrict;

alter table DETALLEPEDIDO
   add constraint FK_DETALLE_PRODUCTO foreign key (ID_PRODUCTO)
      references PRODUCTO (ID_PRODUCTO)
      on delete restrict on update restrict;