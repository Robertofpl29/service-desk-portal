import Link from 'next/link'
import { Suspense } from 'react'
import { Show, SignInButton, SignUpButton } from '@clerk/nextjs'
import Cabecera from '@/components/Cabecera'

export default function Home() {
  return (
    <>
      <Cabecera />
      <main className="contenedor portada">
        <div>
          <h1 className="titulo-grande">Cada trámite con su estado a la vista</h1>
          <p className="texto-grande">
            Recibe solicitudes, revísalas con tu equipo y marca cuándo están resueltas.
            Cada organización ve solo lo suyo.
          </p>
          <Suspense>
            <div className="fila">
              <Show when="signed-out">
                <SignUpButton>
                  <button className="boton">Crear cuenta</button>
                </SignUpButton>
                <SignInButton>
                  <button className="boton-sec">Iniciar sesión</button>
                </SignInButton>
              </Show>
              <Show when="signed-in">
                <Link href="/solicitudes" className="boton">Ir a solicitudes</Link>
              </Show>
            </div>
          </Suspense>
        </div>

        <aside className="ficha ficha-demo e-revision" aria-hidden="true">
          <div className="ficha-cabecera">
            <h3>Constancia de estudios</h3>
            <span className="sello sello-revision">En revisión</span>
          </div>
          <p>Necesito una constancia para postular a una beca.</p>
          <span className="ficha-meta">Mi Universidad</span>
        </aside>
      </main>
    </>
  )
}