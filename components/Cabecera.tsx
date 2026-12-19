import Link from 'next/link'
import { Suspense } from 'react'
import { OrganizationSwitcher, Show, SignInButton, UserButton } from '@clerk/nextjs'

export default function Cabecera() {
  return (
    <header className="cabecera">
      <div className="cabecera-interior">
        <Link href="/" className="marca">Mesa de trámites</Link>
        <Suspense>
          <nav className="nav">
            <Show when="signed-in">
              <Link href="/solicitudes">Solicitudes</Link>
              <Link href="/dashboard">Mi cuenta</Link>
              <OrganizationSwitcher />
              <UserButton />
            </Show>
            <Show when="signed-out">
              <SignInButton>
                <button className="boton-sec">Iniciar sesión</button>
              </SignInButton>
            </Show>
          </nav>
        </Suspense>
      </div>
    </header>
  )
}