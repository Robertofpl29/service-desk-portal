import { pgTable, serial, text, timestamp, integer } from 'drizzle-orm/pg-core'

export const solicitudes = pgTable('solicitudes', {
  id: serial('id').primaryKey(),
  orgId: text('org_id').notNull(),
  userId: text('user_id').notNull(),
  titulo: text('titulo').notNull(),
  descripcion: text('descripcion').notNull(),
  estado: text('estado').notNull().default('pendiente'),
  categoria: text('categoria').notNull().default('otro'),
  prioridad: text('prioridad').notNull().default('media'),
  creadoEn: timestamp('creado_en').defaultNow().notNull(),
})

export const comentarios = pgTable('comentarios', {
  id: serial('id').primaryKey(),
  solicitudId: integer('solicitud_id')
    .notNull()
    .references(() => solicitudes.id, { onDelete: 'cascade' }),
  orgId: text('org_id').notNull(),
  userId: text('user_id').notNull(),
  mensaje: text('mensaje').notNull(),
  creadoEn: timestamp('creado_en').defaultNow().notNull(),
})

export const historialEstados = pgTable('historial_estados', {
  id: serial('id').primaryKey(),
  solicitudId: integer('solicitud_id')
    .notNull()
    .references(() => solicitudes.id, { onDelete: 'cascade' }),
  orgId: text('org_id').notNull(),
  userId: text('user_id').notNull(),
  estadoAnterior: text('estado_anterior').notNull(),
  estadoNuevo: text('estado_nuevo').notNull(),
  creadoEn: timestamp('creado_en').defaultNow().notNull(),
})