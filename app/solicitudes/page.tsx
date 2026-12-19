import { Suspense } from 'react'
import { auth } from '@clerk/nextjs/server'
import { desc, eq } from 'drizzle-orm'
import { db } from '@/db'
import { solicitudes } from '@/db/schema'
import Cabecera from '@/components/Cabecera'
import { crearSolicitud, cambiarEstado } from './actions'

const ESTADOS = [
  { valor: 'pendiente', etiqueta: 'Pendiente', clase: 'pendiente' },
  { valor: 'en revisión', etiqueta: 'En revisión', clase: 'revision' },
  { valor: 'resuelta', etiqueta: 'Resuelta', clase: 'resuelta' },
]

function datosEstado(estado: string) {
  return ESTADOS.find((e) => e.valor === estado) ?? ESTADOS[0]
}

async function Contenido() {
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

  const items = await db
    .select()
    .from(solicitudes)
    .where(eq(solicitudes.orgId, orgId))
    .orderBy(desc(solicitudes.creadoEn))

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
        {items.length === 0 ? (
          <div className="vacio">
            Aún no hay solicitudes. Crea la primera con el formulario.
          </div>
        ) : (
          <ul className="lista">
            {items.map((s) => {
              const estado = datosEstado(s.estado)
              return (
                <li key={s.id} className={`ficha e-${estado.clase}`}>
                  <div className="ficha-cabecera">
                    <h3>{s.titulo}</h3>
                    <span className={`sello sello-${estado.clase}`}>{estado.etiqueta}</span>
                  </div>
                  <p>{s.descripcion}</p>
                  <span className="ficha-meta">
                    Creada el {s.creadoEn.toLocaleDateString('es-PE')}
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
                </li>
              )
            })}
          </ul>
        )}
      </section>
    </div>
  )
}

export default function Solicitudes() {
  return (
    <>
      <Cabecera />
      <main className="contenedor">
        <h1 className="titulo">Solicitudes</h1>
        <p className="suave" style={{ marginBottom: 32 }}>
          Solo las personas de tu organización ven estas solicitudes.
        </p>
        <Suspense fallback={<p className="suave">Cargando...</p>}>
          <Contenido />
        </Suspense>
      </main>
    </>
  )
}