# LabLock

**[Open the live application](https://lablock.onrender.com/)** · [Screenshot gallery](docs/screenshots/README.md) · [Run locally](#run-locally) · [AI-assisted development](#ai-assisted-development)

LabLock is a reservation system for shared GPU workstations and lab equipment. In our college research lab, finding a few consecutive hours on a GPU often meant asking around to see when someone’s experiment would finish. I built LabLock so we could see available hours, book them and give unused time back.

## Features

- **Members** search equipment by name or location, compare specifications, book consecutive hours and view their history. They can cancel upcoming bookings or release active ones early.
- **Administrators** add and edit equipment, manage maintenance, review all reservations and cancel upcoming bookings with a recorded reason.

Bookings last **1–5 hours** and can start today or on any of the next six days. Overnight bookings are allowed. Daily maintenance blocks 08:00–10:00 IST.

## Try a booking

[![LabLock home page and entry point for member registration](docs/screenshots/lablock.webp)](https://lablock.onrender.com/)

1. Select **Get started** and register a member account using sample data.
2. Open **Resources**, choose an operational workstation and select **Tomorrow**.
3. Choose a duration, select **Find next available slot** and confirm the booking.
4. Open **My reservations** and cancel your upcoming booking to free the slot.

[See the booking form and hourly schedule](docs/screenshots/README.md).

## Technology and architecture

Both npm workspaces use **TypeScript**. The **React.js** client uses Vite and Tailwind CSS. It calls an **Express.js** REST API running on **Node.js**. The API validates requests with Zod, checks sessions and permissions, and stores users, equipment and bookings in **MongoDB** through Mongoose.

MongoDB also stores sessions. Unique indexes prevent overlapping bookings for a resource or a member. Booking and maintenance transactions update the same resource so conflicting changes cannot both succeed. On Render, Express serves the built client and API together.

[Architecture and diagrams](docs/architecture.md) · [Requirements](docs/requirements.md) · [REST API](docs/api.md)

## AI-assisted development

I used the **Code0 extension for VS Code** for read-only reviews. It helped me trace requests across the application and spot cases where a successful response could hide a problem, such as a running server with no database connection. I used **Codex** to help implement changes and write tests. The table distinguishes my own checks from automated test results.

| Development activity | How Code0 helped | Independent verification | Outcome |
| --- | --- | --- | --- |
| Requirements and architecture review | Flagged simultaneous bookings and the difference between an operational GPU and a free one. | I checked overlapping bookings, cancellations and maintenance against the intended rules. | Availability is calculated separately from equipment status. MongoDB enforces booking conflicts. |
| Application execution flow and deployment review | Traced how Express could keep running after MongoDB failed to connect. | I checked local readiness with Atlas and saw HTTP 200. Automated tests simulated connection failure. | Production connects before listening and exits on initial failure. Development keeps health checks available. |
| Authentication and session management review | Identified sessions that activity could extend and registration that could succeed before sign-in failed. | I compared idle and absolute expiry and reviewed duplicate registration risk. Tests simulated elapsed time and a failed session save. | Sessions expire after eight hours. If automatic sign-in fails, the account remains usable and the UI directs the member to login. |
| Reservation concurrency and database consistency review | Examined how slot indexes, cancellations and maintenance transactions interact. | Automated tests raced requests and checked the stored bookings. A manual two-member check remains undocumented. | The design retains both indexes and the shared resource update. Tests confirm only one conflicting request succeeds. |

[Read the Code0 activity log and implementation evidence](docs/code0-usage.md).

## Run locally

### Prerequisites

Use Git, Node.js 24, npm and a MongoDB replica set with transaction support. For Atlas, allow your development IP and give a database user read/write access to a dedicated development database.

### Installation

```bash
git clone https://github.com/Rizzy-2005/lablock.git
cd lablock
npm ci
```

### Environment configuration

Copy the template once. Skip this step if you already have `server/.env`.

**Windows PowerShell**

```powershell
Copy-Item server/.env.example server/.env
```

**macOS or Linux**

```bash
cp server/.env.example server/.env
```

Set `MONGODB_URI` in `server/.env` to your development database URI. Generate a private `SESSION_SECRET` with the command below and paste its output into the file. Keep the file out of Git.

```bash
node -p "require('node:crypto').randomBytes(32).toString('base64')"
```

### Administrator and database seeding

For an empty database, set `MONGODB_URI`, `ADMIN_NAME`, `ADMIN_EMAIL` and `ADMIN_PASSWORD` in a temporary shell. Use a new email and a password of at least 12 characters and at most 72 UTF-8 bytes. The scripts do not load `server/.env`. The [PowerShell and Bash examples](docs/local-setup.md) prompt for private values.

```bash
npm run create-admin -w server
npm run seed:resources
```

The first command creates a local administrator. The second adds eight example resources. For an existing administrator, set only `MONGODB_URI` and `ADMIN_EMAIL` and run the seed command.

### Application startup

```bash
npm run dev
```

Open [LabLock on localhost](http://localhost:5173). Register a separate member account to book equipment, or sign in with the administrator account to manage it. If sign-in fails, check [database readiness](http://127.0.0.1:3000/api/v1/health/ready).

## Tests and build

Run from the repository root. Tests use isolated MongoDB instances and may download a MongoDB binary on the first run.

```bash
npm test
npm run typecheck
npm run lint
npm run format:check
npm run build
```

[Testing guide and results](docs/testing.md)

For production, set `NODE_ENV=production`, `MONGODB_URI` and `SESSION_SECRET` on the host. Run `npm ci --include=dev`, `npm run build` and `npm start` behind an HTTPS proxy.

## Known limitations

LabLock tracks reservations without monitoring GPU processes or actual utilisation. Another member can take a displayed slot before confirmation. The administrator reservation list has no pagination.
