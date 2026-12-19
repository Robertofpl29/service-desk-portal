import { Suspense } from 'react'
import { auth, currentUser } from '@clerk/nextjs/server'
import Cabecera from '@/components/Cabecera'

async function Contenido() {
  await auth.protect()
  const { orgId, orgRole } = await auth()
  const user = await currentUser()

  return (
    <section className="tarjeta">
      <dl className="datos">
        <dt>Nombre</dt>
        <dd>{user?.firstName}</dd>
        <dt>Correo</dt>
        <dd>{user?.emailAddresses[0]?.emailAddress}</dd>
        <dt>Organización</dt>
        <dd>{orgId ?? 'Ninguna seleccionada'}</dd>
        <dt>Rol</dt>
        <dd>{orgRole === 'org:admin' ? 'Administrador' : orgRole ? 'Miembro' : 'Sin rol'}</dd>
      </dl>
    </section>
  )
}

async function RespuestaGo() {
  const { getToken } = await auth()
  const token = await getToken()
  const base = process.env.API_URL ?? 'http://localhost:8080'

  try {
    const res = await fetch(`${base}/me`, {
      headers: { Authorization: `Bearer ${token}` },
      cache: 'no-store',
    })
    const datos = await res.json()
    return (
      <section className="tarjeta" style={{ marginTop: 24 }}>
        <p className="suave" style={{ marginTop: 0 }}>
          Lo que la API en Go leyó de tu sesión (estado {res.status}):
        </p>
        <pre style={{ margin: 0, overflow: 'auto' }}>{JSON.stringify(datos, null, 2)}</pre>
      </section>
    )
  } catch {
    return (
      <div className="vacio" style={{ marginTop: 24 }}>
        La API en Go no responde. Enciéndela con <code>go run .</code> dentro de la carpeta api.
      </div>
    )
  }
}

export default function Dashboard() {
  return (
    <>
      <Cabecera />
      <main className="contenedor">
        <h1 className="titulo" style={{ marginBottom: 24 }}>Mi cuenta</h1>
        <Suspense fallback={<p className="suave">Cargando...</p>}>
          <Contenido />
          <RespuestaGo />
        </Suspense>
      </main>
    </>
  )
}