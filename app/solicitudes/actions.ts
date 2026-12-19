'use server'

import { auth } from '@clerk/nextjs/server'
import { revalidatePath } from 'next/cache'
import { and, eq } from 'drizzle-orm'
import { db } from '@/db'
import { comentarios, historialEstados, solicitudes } from '@/db/schema'

export async function crearSolicitud(formData: FormData) {
  const { userId, orgId, getToken } = await auth()
  if (!userId || !orgId) {
    throw new Error('Necesitas iniciar sesión y elegir una organización')
  }

  const titulo = String(formData.get('titulo') ?? '').trim()
  const descripcion = String(formData.get('descripcion') ?? '').trim()
  if (!titulo || !descripcion) return

  let categoria = 'otro'
  let prioridad = 'media'

  try {
    const token = await getToken()
    const base = process.env.API_URL ?? 'http://localhost:8080'
    const res = await fetch(`${base}/clasificar`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify({ titulo, descripcion }),
      cache: 'no-store',
    })

    if (!res.ok) {
      const errText = await res.text()
      console.error(`POST /clasificar respondió ${res.status}:`, errText)
    } else {
      const data = await res.json()
      if (typeof data.categoria === 'string' && data.categoria) {
        categoria = data.categoria
      }
      if (typeof data.prioridad === 'string' && data.prioridad) {
        prioridad = data.prioridad
      }
    }
  } catch (err) {
    console.error('Error llamando a /clasificar:', err)
  }

  await db
    .insert(solicitudes)
    .values({ orgId, userId, titulo, descripcion, categoria, prioridad })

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

  const [actual] = await db
    .select({ estado: solicitudes.estado })
    .from(solicitudes)
    .where(and(eq(solicitudes.id, id), eq(solicitudes.orgId, orgId)))

  if (!actual || actual.estado === estado) return

  await db
    .update(solicitudes)
    .set({ estado })
    .where(and(eq(solicitudes.id, id), eq(solicitudes.orgId, orgId)))

  await db.insert(historialEstados).values({
    solicitudId: id,
    orgId,
    userId,
    estadoAnterior: actual.estado,
    estadoNuevo: estado,
  })

  revalidatePath('/solicitudes')
}

export async function agregarComentario(formData: FormData) {
  const { userId, orgId } = await auth()
  if (!userId || !orgId) {
    throw new Error('Necesitas iniciar sesión y elegir una organización')
  }

  const solicitudId = Number(formData.get('solicitudId'))
  const mensaje = String(formData.get('mensaje') ?? '').trim()
  if (!Number.isInteger(solicitudId) || !mensaje) return

  await db.insert(comentarios).values({
    solicitudId,
    orgId,
    userId,
    mensaje,
  })

  revalidatePath('/solicitudes')
}