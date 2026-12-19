# Service Desk Portal

A request and paperwork portal for multiple organizations. Each organization manages its own requests and only sees its own data. Within each one, administrators update the status of each request.

![Requests view](docs/capturas/solicitudes.png)

## Features

- Sign up and sign in (email or Google) with Clerk.
- **Multi-organization:** a user can belong to several organizations and switch between them.
- Create requests with a title and description.
- Request statuses: pending, in review and resolved, shown as color-coded stamps.
- **Roles:** only the organization admin can change a request's status. The rule is enforced on the server, not just in the UI.
- Protected routes: without a session, access redirects to sign-in.

## Tech stack

| Layer | Tool |
|---|---|
| Framework | Next.js (App Router) and TypeScript |
| Authentication and organizations | Clerk |
| Database | PostgreSQL on Neon (serverless) |
| ORM | Drizzle ORM |
| Styling | Custom CSS |

## How data is isolated between organizations

Each request is stored with the Clerk `org_id`. Every query filters by the active organization of the session, and updates require both the request `id` **and** the `org_id` to match. An admin from one organization therefore cannot read or modify another organization's requests, even if they know a request's identifier.

## Run it locally

Requirements: Node.js 20 or later, a free [Clerk](https://clerk.com) account and a [Neon](https://neon.tech) database.

```bash
git clone https://github.com/Robertofpl29/service-desk-portal.git
cd service-desk-portal
npm install
```

1. Copy `.env.example` to `.env.local` and fill in the values:

```
NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY=
CLERK_SECRET_KEY=
DATABASE_URL=
```

2. In the Clerk Dashboard, create an application and enable **Organizations**.
3. Create the table in your database:

```bash
npx drizzle-kit push
```

4. Start the dev server:

```bash
npm run dev
```

Open `http://localhost:3000`.

## Project structure

```
app/
  solicitudes/   request list, form and server actions
  dashboard/     account and active organization details
  sign-in/       sign-in page (Clerk)
  sign-up/       sign-up page (Clerk)
components/      shared header
db/              connection and schema (Drizzle)
proxy.ts         Clerk middleware
```

## Roadmap

- [x] Authentication with Clerk
- [x] Organizations and roles
- [x] Neon database with Drizzle
- [x] Requests isolated per organization
- [x] Status changes restricted to admins
- [ ] Go API that verifies the Clerk session
- [ ] Automatic request classification with AI
- [ ] Comments and status history
- [ ] Cloud deployment

## Author

Roberto Palacios · [GitHub](https://github.com/Robertofpl29)
