# Service Desk Portal

A request and paperwork portal for multiple organizations. Each organization manages its own requests and only sees its own data. Within each one, administrators update the status of each request, and an AI model classifies new requests automatically.

**Live demo:** https://service-desk-portal-iota.vercel.app

> The Go API runs on Render's free plan, which sleeps after a period of inactivity. The first load can take up to a minute.

## Features

- Sign up and sign in (email or Google) with Clerk.
- Multi-organization: a user can belong to several organizations and switch between them.
- Create requests with a title and description.
- Automatic classification with AI (Google Gemini): each request gets a category (access, billing, technical support, paperwork, other) and a priority (low, medium, high).
- Request statuses: pending, in review and resolved, shown as color-coded stamps.
- Status history: every status change is recorded.
- Comments on each request.
- Search and filters by text, status, category and priority.
- Roles: only the organization admin can change a request's status. The rule is enforced on the server, not just in the UI.
- Protected routes: without a session, access redirects to sign-in.

## Tech stack

| Layer | Tool |
|---|---|
| Framework | Next.js (App Router) and TypeScript |
| Authentication and organizations | Clerk |
| API | Go (`net/http`) with Clerk session verification |
| Database | PostgreSQL on Neon (serverless) |
| ORM | Drizzle ORM (frontend) and pgx (Go API) |
| AI | Google Gemini API |
| Styling | Custom CSS |
| Deployment | Vercel (frontend) and Render (API) |

## Architecture

```
Browser ──► Next.js (Vercel) ──► Go API (Render) ──► PostgreSQL (Neon)
                │                      │
                └──► Clerk (auth)      └──► Gemini API (classification)
```

Server-rendered pages in Next.js call the Go API with the user's Clerk token. The API verifies the token, reads the active organization from the session and queries the database.

## How data is isolated between organizations

Each request is stored with the Clerk `org_id`. Every query filters by the active organization of the session, and updates require both the request id and the `org_id` to match. The Go API takes the organization from the verified Clerk token, never from the client. An admin from one organization therefore cannot read or modify another organization's requests, even if they know a request's identifier. Comments and status history are filtered by `org_id` in the same way.

## API endpoints

| Method | Route | Description | Auth |
|---|---|---|---|
| GET | `/health` | Checks that the API is running | No |
| GET | `/me` | User and active organization from the session | Yes |
| GET | `/solicitudes` | Lists the active organization's requests | Yes |
| POST | `/clasificar` | Classifies a request with Gemini | Yes |

Protected routes expect the header `Authorization: Bearer <Clerk token>`.

## Run it locally

Requirements: Node.js 20 or later, Go, a free [Clerk](https://clerk.com/) account, a [Neon](https://neon.tech/) database and a [Gemini API key](https://aistudio.google.com/).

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
   GEMINI_API_KEY=
   API_URL=http://localhost:8080
   ```

2. In the Clerk Dashboard, create an application and enable Organizations.
3. Create the tables in your database:

   ```bash
   npx drizzle-kit push
   ```

4. Start the Go API (terminal 1). It reads `../.env.local`:

   ```bash
   cd api
   go run .
   ```

5. Start the dev server (terminal 2, from the project root):

   ```bash
   npm run dev
   ```

Open http://localhost:3000.

## Environment variables

Never commit these values. They are ignored by `.gitignore`.

| Variable | Used by | Description |
|---|---|---|
| `NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY` | Frontend | Clerk publishable key |
| `CLERK_SECRET_KEY` | Frontend and API | Clerk secret key (same Clerk instance in both) |
| `DATABASE_URL` | Frontend and API | PostgreSQL connection string |
| `API_URL` | Frontend | Public URL of the Go API, no trailing slash |
| `GEMINI_API_KEY` | API | Google Gemini API key |
| `PORT` | API | Port to listen on (Render sets it; defaults to 8080) |
| `ALLOWED_ORIGINS` | API | Comma-separated origins allowed by CORS, no trailing slash |

## Deployment

**Go API on Render**

- Web Service connected to this repository.
- Root Directory: `api`
- Build Command: `go build -o server .`
- Start Command: `./server`
- Environment variables: `CLERK_SECRET_KEY`, `DATABASE_URL`, `GEMINI_API_KEY`, `ALLOWED_ORIGINS`.

**Frontend on Vercel**

- Project connected to this repository (the `api` folder is ignored).
- Environment variables: the frontend ones above, with `API_URL` pointing to the public Render URL.
- After changing an environment variable, redeploy so it takes effect.

## Project structure

```
app/
  solicitudes/   request list, filters, form and server actions
  dashboard/     account and active organization details
  sign-in/       sign-in page (Clerk)
  sign-up/       sign-up page (Clerk)
components/      shared header
db/              connection and schema (Drizzle)
api/             Go API (Clerk verification, requests, AI classification)
proxy.ts         Clerk middleware
```

## Roadmap

- [x] Authentication with Clerk
- [x] Organizations and roles
- [x] Neon database with Drizzle
- [x] Requests isolated per organization
- [x] Status changes restricted to admins
- [x] Go API that verifies the Clerk session
- [x] Automatic request classification with AI
- [x] Comments and status history
- [x] Cloud deployment

## Notes

- Clerk is currently using a development instance. A production setup requires creating the production instance and updating the keys in Vercel and Render.
- On Render's free plan the API sleeps after inactivity.

## Author

Roberto Palacios · [GitHub](https://github.com/Robertofpl29)
