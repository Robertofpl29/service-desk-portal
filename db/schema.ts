import { pgTable, serial, text, timestamp } from 'drizzle-orm/pg-core'

export const solicitudes = pgTable('solicitudes', {
  id: serial('id').primaryKey(),
  orgId: text('org_id').notNull(),
  userId: text('user_id').notNull(),
  titulo: text('titulo').notNull(),
  descripcion: text('descripcion').notNull(),
  estado: text('estado').notNull().default('pendiente'),
  creadoEn: timestamp('creado_en').defaultNow().notNull(),
})