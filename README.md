# LabLock

**Know what's available. Reserve what you need.**

LabLock is a planned shared technical resource reservation and management platform for research laboratories, educational institutions and engineering workspaces.

**Status** — Authentication, the workspace overview, resource catalogue and administrator resource management are implemented. Reservations and scheduling remain planned.

## Run locally

Use Node.js 24 and run `npm ci` from the repository root. Copy `server/.env.example` to `server/.env` for a new installation. Keep existing local values when upgrading. Set `MONGODB_URI` to the intended application database and set `SESSION_SECRET` to a private random value. Generate one locally with `node -p "require('node:crypto').randomBytes(32).toString('base64')"`. Never commit the output. The server checks for at least 32 characters with 12 distinct characters. Keep the secret stable across restarts.

Run `npm run dev` and open http://localhost:5173. Vite proxies API calls to port 3000. Without MongoDB, development health diagnostics still work and authentication returns 503. Production requires MongoDB and HTTPS behind one trusted proxy. Set configuration through the hosting environment, build with `npm run build` and run `npm start`.

## Create an administrator

Supply `MONGODB_URI`, `ADMIN_NAME`, `ADMIN_EMAIL` and `ADMIN_PASSWORD` to the script process through your environment or secret manager. Verify the database target first. The script does not load the server environment file. Use a new email address and a password of at least 12 characters within 72 UTF-8 bytes.

Run `npm run create-admin -w server` from the repository root with development dependencies installed. Clear the temporary credentials afterwards. This command only creates a new account. An existing email causes a non-zero exit and leaves the account unchanged.

## Manage and seed resources

Members and administrators can browse `/resources` and open a resource for full specifications. Administrators can add, edit and change conditions at `/admin/resources`. Operational status describes equipment condition only. It does not indicate booking availability.

To populate a demo database, provide `MONGODB_URI` for the intended database and `ADMIN_EMAIL` for an existing administrator there in the process environment. Verify the database target before running `npm run seed:resources` at the repository root with development dependencies installed. The script does not load `server/.env` or require an administrator password. It never runs at application startup.

The script attempts eight inserts, including one GPU workstation under maintenance. Fixed IDs and unique normalised names prevent duplicates. Reruns skip existing entries, including renamed examples. They never reset edits, delete resources or create accounts.

## Authentication and tests

The API uses POST requests to `/api/v1/auth/register`, `/api/v1/auth/login` and `/api/v1/auth/logout`. Browser writes require a matching Origin and the custom header `X-LabLock: 1`. GET `/api/v1/auth/me` resolves the current account from an eight-hour session. Keep the Vite proxy's original Host header. Login and registration share a per-process limit of 15 attempts per IP every 15 minutes.

Run `npm test` for the server tests. Authentication tests launch an isolated MongoDB process on loopback. The test runner may download a MongoDB binary on first use. To use an existing executable instead, set `MONGOMS_SYSTEM_BINARY` to its absolute path. Tests never need Atlas credentials.

## Why LabLock?

Students and researchers running machine learning experiments often coordinate access to scarce GPU workstations through messages. It can be hard to tell when a machine will be free, and two people can plan around the same time. Administrators also need a reliable way to communicate downtime.

The goals are to make availability visible, prevent conflicting bookings and put unused hours back into circulation.

## Planned features

- Members will be able to check daily availability alongside existing resource specifications.
- Members will be able to reserve consecutive hourly slots across midnight, review history, cancel upcoming bookings and release active bookings early.
- Administrators will be able to review bookings and record reasons for cancellations.

## Proposed architecture

Two npm workspaces will share one repository. A React, TypeScript, Vite and Tailwind CSS client will call a Node.js and Express REST API. The TypeScript backend will organise features in a modular monolith, validate input with Zod and use Mongoose to store data in MongoDB Atlas. One Render web service will serve the compiled client and API.

See the [requirements and acceptance criteria](docs/requirements.md) and [architecture proposal](docs/architecture.md).
