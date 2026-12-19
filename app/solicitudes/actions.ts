'use server'

import { auth } from '@clerk/nextjs/server'
import { revalidatePath } from 'next/cache'
import { and, eq } from 'drizzle-orm'
import { db } from '@/db'
import { solicitudes } from '@/db/schema'

export async function crearSolicitud(formData: FormData) {
  const { userId, orgId } = await auth()
  if (!userId || !orgId) {
    throw new Error('Necesitas iniciar sesión y elegir una organización')
  }

  const titulo = String(formData.get('titulo') ?? '').trim()
  const descripcion = String(formData.get('descripcion') ?? '').trim()
  if (!titulo || !descripcion) return

  await db.insert(solicitudes).values({ orgId, userId, titulo, descripcion })
  revalidatePath('/solicitudes')
}

const ESTADOS = ['pendiente', 'en revisión', 'resuelta']

export async function cambiarEstado(formData: FormData) {
  const { userId, orgId, orgRole } = await auth()
  if (!userId || !orgId) {
    throw new Error('Necesitas iniciar sesión y elegir una organización')
  }
  if (orgRole !== 'org:admin') {
    throw new Error('Solo un administrador puede cambiar el estado')
  }

  const id = Number(formData.get('id'))
  const estado = String(formData.get('estado') ?? '')
  if (!Number.isInteger(id) || !ESTADOS.includes(estado)) return

  await db
    .update(solicitudes)
    .set({ estado })
    .where(and(eq(solicitudes.id, id), eq(solicitudes.orgId, orgId)))

  revalidatePath('/solicitudes')
}