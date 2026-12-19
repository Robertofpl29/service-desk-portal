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

export default function Dashboard() {
  return (
    <>
      <Cabecera />
      <main className="contenedor">
        <h1 className="titulo" style={{ marginBottom: 24 }}>Mi cuenta</h1>
        <Suspense fallback={<p className="suave">Cargando...</p>}>
          <Contenido />
        </Suspense>
      </main>
    </>
  )
}