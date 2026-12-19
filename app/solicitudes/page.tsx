import { Suspense } from 'react'
import Link from 'next/link'
import { auth } from '@clerk/nextjs/server'
import { asc, eq } from 'drizzle-orm'
import Cabecera from '@/components/Cabecera'
import { db } from '@/db'
import { comentarios, historialEstados } from '@/db/schema'
import { crearSolicitud, cambiarEstado, agregarComentario } from './actions'

export const dynamic = "force-dynamic";

const ESTADOS = [
  { valor: 'pendiente', etiqueta: 'Pendiente', clase: 'pendiente' },
  { valor: 'en revisión', etiqueta: 'En revisión', clase: 'revision' },
  { valor: 'resuelta', etiqueta: 'Resuelta', clase: 'resuelta' },
]

const CATEGORIAS = [
  { valor: 'acceso', etiqueta: 'Acceso' },
  { valor: 'facturacion', etiqueta: 'Facturación' },
  { valor: 'soporte_tecnico', etiqueta: 'Soporte técnico' },
  { valor: 'tramite', etiqueta: 'Trámite' },
  { valor: 'otro', etiqueta: 'Otro' },
]

const PRIORIDADES = [
  { valor: 'alta', etiqueta: 'Alta' },
  { valor: 'media', etiqueta: 'Media' },
  { valor: 'baja', etiqueta: 'Baja' },
]

type Filtros = {
  q?: string
  estado?: string
  categoria?: string
  prioridad?: string
}

type Solicitud = {
  id: number
  titulo: string
  descripcion: string
  estado: string
  categoria: string
  prioridad: string
  creadoEn: string
}

function datosEstado(estado: string) {
  return ESTADOS.find((e) => e.valor === estado) ?? ESTADOS[0]
}

function etiquetaCategoria(categoria: string) {
  const limpia = (categoria || 'otro').replaceAll('_', ' ')
  return limpia.charAt(0).toUpperCase() + limpia.slice(1)
}

function estiloPrioridad(prioridad: string) {
  if (prioridad === 'alta') {
    return { backgroundColor: '#fee2e2', color: '#991b1b' }
  }
  if (prioridad === 'baja') {
    return { backgroundColor: '#dcfce7', color: '#166534' }
  }
  return { backgroundColor: '#fef3c7', color: '#92400e' }
}

async function cargarSolicitudes(): Promise<Solicitud[] | null> {
  const { getToken } = await auth()
  const token = await getToken()
  const base = process.env.API_URL ?? 'http://localhost:8080'

  try {
    const res = await fetch(`${base}/solicitudes`, {
      headers: { Authorization: `Bearer ${token}` },
      cache: 'no-store',
    })
    if (!res.ok) return null
    return await res.json()
  } catch {
    return null
  }
}

async function Contenido({ filtros }: { filtros: Filtros }) {
  await auth.protect()
  const { orgId, orgRole } = await auth()

  if (!orgId) {
    return (
      <div className="vacio">
        Elige o crea una organización en el selector de arriba para ver sus solicitudes.
      </div>
    )
  }

  const esAdmin = orgRole === 'org:admin'
  const [items, todosComentarios, todoHistorial] = await Promise.all([
    cargarSolicitudes(),
    db
      .select()
      .from(comentarios)
      .where(eq(comentarios.orgId, orgId))
      .orderBy(asc(comentarios.creadoEn)),
    db
      .select()
      .from(historialEstados)
      .where(eq(historialEstados.orgId, orgId))
      .orderBy(asc(historialEstados.creadoEn)),
  ])

  const q = (filtros.q ?? '').trim().toLowerCase()
  const estadoFiltro = filtros.estado ?? ''
  const categoriaFiltro = filtros.categoria ?? ''
  const prioridadFiltro = filtros.prioridad ?? ''
  const hayFiltros = Boolean(q || estadoFiltro || categoriaFiltro || prioridadFiltro)

  const itemsFiltrados =
    items === null
      ? null
      : items.filter((s) => {
          if (estadoFiltro && s.estado !== estadoFiltro) return false
          if (categoriaFiltro && (s.categoria || 'otro') !== categoriaFiltro) return false
          if (prioridadFiltro && (s.prioridad || 'media') !== prioridadFiltro) return false
          if (q) {
            const texto = `${s.titulo} ${s.descripcion}`.toLowerCase()
            if (!texto.includes(q)) return false
          }
          return true
        })

  const totalItems = items?.length ?? 0
  const mostradosItems = itemsFiltrados?.length ?? 0

  return (
    <div className="dos-col">
      <section className="tarjeta">
        <form action={crearSolicitud} className="formulario">
          <label htmlFor="titulo">Título</label>
          <input id="titulo" name="titulo" className="campo" required />
          <label htmlFor="descripcion">Descripción</label>
          <textarea id="descripcion" name="descripcion" className="campo" required />
          <button type="submit" className="boton">Crear solicitud</button>
        </form>
      </section>

      <section>
        <form
          method="GET"
          className="filtros-barra"
          style={{
            display: 'grid',
            gridTemplateColumns: 'minmax(190px, 1.8fr) repeat(3, minmax(130px, 1fr)) auto',
            gap: 10,
            alignItems: 'center',
            marginBottom: 10,
            padding: 12,
            backgroundColor: '#ffffff',
            border: '1px solid #e2e8f0',
            borderRadius: 14,
            boxShadow: '0 1px 2px rgba(15, 23, 42, 0.04)',
          }}
        >
          <input
            type="search"
            name="q"
            defaultValue={filtros.q ?? ''}
            placeholder="Buscar solicitud..."
            aria-label="Buscar solicitud"
            style={{
              height: 40,
              padding: '0 12px',
              borderRadius: 10,
              border: '1px solid #cbd5e1',
              fontSize: 14,
              backgroundColor: '#f8fafc',
              color: '#0f172a',
              outline: 'none',
            }}
          />

          <select
            name="estado"
            defaultValue={estadoFiltro}
            aria-label="Filtrar por estado"
            style={{
              height: 40,
              padding: '0 10px',
              borderRadius: 10,
              border: '1px solid #cbd5e1',
              fontSize: 13,
              backgroundColor: '#ffffff',
              color: '#334155',
              cursor: 'pointer',
            }}
          >
            <option value="">Estado: todos</option>
            {ESTADOS.map((e) => (
              <option key={e.valor} value={e.valor}>
                {e.etiqueta}
              </option>
            ))}
          </select>

          <select
            name="categoria"
            defaultValue={categoriaFiltro}
            aria-label="Filtrar por categoría"
            style={{
              height: 40,
              padding: '0 10px',
              borderRadius: 10,
              border: '1px solid #cbd5e1',
              fontSize: 13,
              backgroundColor: '#ffffff',
              color: '#334155',
              cursor: 'pointer',
            }}
          >
            <option value="">Categoría: todas</option>
            {CATEGORIAS.map((c) => (
              <option key={c.valor} value={c.valor}>
                {c.etiqueta}
              </option>
            ))}
          </select>

          <select
            name="prioridad"
            defaultValue={prioridadFiltro}
            aria-label="Filtrar por prioridad"
            style={{
              height: 40,
              padding: '0 10px',
              borderRadius: 10,
              border: '1px solid #cbd5e1',
              fontSize: 13,
              backgroundColor: '#ffffff',
              color: '#334155',
              cursor: 'pointer',
            }}
          >
            <option value="">Prioridad: todas</option>
            {PRIORIDADES.map((p) => (
              <option key={p.valor} value={p.valor}>
                {p.etiqueta}
              </option>
            ))}
          </select>

          <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
            <button
              type="submit"
              style={{
                height: 40,
                padding: '0 16px',
                borderRadius: 10,
                border: 'none',
                backgroundColor: '#0f3d2e',
                color: '#ffffff',
                fontSize: 13,
                fontWeight: 600,
                cursor: 'pointer',
                whiteSpace: 'nowrap',
              }}
            >
              Aplicar
            </button>

            {hayFiltros && (
              <Link
                href="/solicitudes"
                style={{
                  height: 40,
                  display: 'inline-flex',
                  alignItems: 'center',
                  padding: '0 10px',
                  borderRadius: 10,
                  fontSize: 13,
                  fontWeight: 500,
                  color: '#64748b',
                  textDecoration: 'none',
                  whiteSpace: 'nowrap',
                }}
              >
                Limpiar
              </Link>
            )}
          </div>
        </form>

        {items !== null && (
          <p
            className="suave"
            style={{ fontSize: 13, marginBottom: 14, paddingLeft: 2 }}
          >
            Mostrando {mostradosItems} de {totalItems} solicitudes
          </p>
        )}

        {itemsFiltrados === null ? (
          <div className="vacio">
            No se pudo cargar la lista. Comprueba que la API en Go esté encendida
            (<code>go run .</code> dentro de la carpeta api).
          </div>
        ) : itemsFiltrados.length === 0 ? (
          <div className="vacio">
            {hayFiltros
              ? 'No hay solicitudes que coincidan con los filtros.'
              : 'Aún no hay solicitudes. Crea la primera con el formulario.'}
          </div>
        ) : (
          <ul className="lista">
            {itemsFiltrados.map((s) => {
              const estado = datosEstado(s.estado)
              const prioridad = s.prioridad || 'media'
              const comentariosSolicitud = todosComentarios.filter(
                (c) => c.solicitudId === s.id
              )
              const historialSolicitud = todoHistorial.filter(
                (h) => h.solicitudId === s.id
              )

              return (
                <li key={s.id} className={`ficha e-${estado.clase}`}>
                  <div className="ficha-cabecera">
                    <h3>{s.titulo}</h3>
                    <span className={`sello sello-${estado.clase}`}>{estado.etiqueta}</span>
                  </div>
                  <p>{s.descripcion}</p>
                  <div
                    style={{
                      display: 'flex',
                      flexWrap: 'wrap',
                      gap: 8,
                      marginTop: 8,
                      marginBottom: 8,
                      fontSize: 12,
                      fontWeight: 600,
                    }}
                  >
                    <span
                      style={{
                        backgroundColor: '#f1f5f9',
                        color: '#334155',
                        padding: '2px 10px',
                        borderRadius: 999,
                      }}
                    >
                      {etiquetaCategoria(s.categoria)}
                    </span>
                    <span
                      style={{
                        ...estiloPrioridad(prioridad),
                        padding: '2px 10px',
                        borderRadius: 999,
                      }}
                    >
                      Prioridad {prioridad}
                    </span>
                  </div>
                  <span className="ficha-meta">
                    Creada el {new Date(s.creadoEn).toLocaleDateString('es-PE')}
                  </span>

                  {esAdmin && (
                    <form action={cambiarEstado} className="acciones-estado">
                      <input type="hidden" name="id" value={s.id} />
                      {ESTADOS.map((e) => (
                        <button
                          key={e.valor}
                          name="estado"
                          value={e.valor}
                          className="boton-mini"
                          disabled={s.estado === e.valor}
                        >
                          {e.etiqueta}
                        </button>
                      ))}
                    </form>
                  )}

                  {historialSolicitud.length > 0 && (
                    <div
                      style={{
                        marginTop: 12,
                        paddingTop: 10,
                        borderTop: '1px solid #e2e8f0',
                        fontSize: 12,
                        color: '#475569',
                      }}
                    >
                      <strong>Historial de estados:</strong>
                      <ul style={{ marginTop: 4, paddingLeft: 16 }}>
                        {historialSolicitud.map((h) => (
                          <li key={h.id}>
                            {h.estadoAnterior} → <strong>{h.estadoNuevo}</strong> (
                            {new Date(h.creadoEn).toLocaleString('es-PE')})
                          </li>
                        ))}
                      </ul>
                    </div>
                  )}

                  <div
                    style={{
                      marginTop: 12,
                      paddingTop: 10,
                      borderTop: '1px solid #e2e8f0',
                    }}
                  >
                    <strong style={{ fontSize: 12, color: '#334155' }}>
                      Comentarios ({comentariosSolicitud.length})
                    </strong>
                    {comentariosSolicitud.length > 0 && (
                      <ul
                        style={{
                          marginTop: 6,
                          marginBottom: 8,
                          display: 'flex',
                          flexDirection: 'column',
                          gap: 6,
                          listStyle: 'none',
                          padding: 0,
                        }}
                      >
                        {comentariosSolicitud.map((c) => (
                          <li
                            key={c.id}
                            style={{
                              backgroundColor: '#f8fafc',
                              padding: '6px 10px',
                              borderRadius: 6,
                              fontSize: 13,
                            }}
                          >
                            <p style={{ margin: 0 }}>{c.mensaje}</p>
                            <span style={{ fontSize: 11, color: '#64748b' }}>
                              {new Date(c.creadoEn).toLocaleString('es-PE')}
                            </span>
                          </li>
                        ))}
                      </ul>
                    )}
                    <form
                      action={agregarComentario}
                      style={{ display: 'flex', gap: 8, marginTop: 6 }}
                    >
                      <input type="hidden" name="solicitudId" value={s.id} />
                      <input
                        name="mensaje"
                        className="campo"
                        placeholder="Escribe un comentario..."
                        style={{ flex: 1, padding: '6px 10px', fontSize: 13 }}
                        required
                      />
                      <button type="submit" className="boton-mini">
                        Enviar
                      </button>
                    </form>
                  </div>
                </li>
              )
            })}
          </ul>
        )}
      </section>
    </div>
  )
}

export default async function Solicitudes({
  searchParams,
}: {
  searchParams: Promise<Filtros>
}) {
  const filtros = await searchParams

  return (
    <>
      <Cabecera />
      <main className="contenedor">
        <h1 className="titulo">Solicitudes</h1>
        <p className="suave" style={{ marginBottom: 32 }}>
          Solo las personas de tu organización ven estas solicitudes.
        </p>
        <Suspense fallback={<p className="suave">Cargando...</p>}>
          <Contenido filtros={filtros} />
        </Suspense>
      </main>
    </>
  )
}