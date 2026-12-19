# LabLock

**Live deployment on Render** · [https://lablock.onrender.com/](https://lablock.onrender.com/)

[Sign in](https://lablock.onrender.com/login) · [Create a member account](https://lablock.onrender.com/register) · [Screenshots](#screenshots) · [AI-assisted development](#ai-assisted-development) · [Run locally](#run-locally)

LabLock helps students and researchers reserve shared GPU workstations and lab equipment. In our college research lab, finding a few consecutive hours on a GPU often meant asking around to see when someone’s experiment would finish. I built LabLock so we could check availability, book time and give unused hours back.

## Demo accounts

[Sign in to the live demo](https://lablock.onrender.com/login) with either account. No local setup is required.

| Role | Email | Password |
| --- | --- | --- |
| Student (member) | student@gmail.com | `student@123456` |
| Administrator | admin@gmail.com | `admin@123456` |

These accounts are shared. Use sample data, cancel only your own test bookings and sign out when finished.

## Features and functionality

### Members

- **Find equipment.** Search by name or location, filter by category or condition and compare technical specifications.
- **Check availability.** Pick a date and duration to see which start times fit, or jump to the next available slot.
- **Reserve consecutive hours.** Book 1–5 hours starting today or on any of the next six days. Overnight bookings can cross midnight.
- **Manage bookings.** View active, upcoming and past reservations. Cancel before a booking starts or release unused full hours if an experiment finishes early.

### Administrators

- **Manage the catalogue.** Add equipment and update its location, description and specifications.
- **Coordinate maintenance.** Record why a resource is offline and restore it when ready. Active or upcoming bookings block the switch to maintenance.
- **Review reservations.** Filter all bookings by resource, date or status. Cancelling an upcoming booking requires a reason.

## Technology and architecture

```mermaid
flowchart LR
  Client["React.js in the browser"]
  subgraph Render["Render web service"]
    Server["Node.js and Express.js"]
    Assets["React build"]
    API["REST API"]
    Server --> Assets
    Server --> API
  end
  Client -->|HTTPS| Server
  API -->|Mongoose| DB[("MongoDB")]
  API -->|Session store| DB
```

The client and server use **TypeScript**. A single Express application hosts the React client and the REST API. The frontend uses Vite and Tailwind CSS. The server checks sessions and permissions, validates requests with Zod and applies booking rules in Indian Standard Time (IST).

MongoDB prevents overlapping bookings for both equipment and members. Booking and maintenance transactions update the same resource, so a workstation cannot go offline while a conflicting booking succeeds.

[Architecture and data model](docs/architecture.md) · [Booking rules](docs/requirements.md#booking-rules) · [REST API](docs/api.md)

## Screenshots

### Member booking

The member has selected three consecutive hours on CAD Workstation 01. The summary shows the booking runs from 13:00 to 16:00 IST. The daily maintenance window blocks 08:00?10:00 IST.

![Hourly grid with three selected slots and a booking summary](docs/screenshots/booking-summary.png)

### Administrator resource management

Administrators can see which resources are operational, edit equipment details and restore resources after maintenance.

![Resource list with locations, operational status and maintenance controls](docs/screenshots/manage-resources.png)

[View all nine screenshots](docs/screenshots/README.md), including the member dashboard, overnight bookings and early release.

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

- Bookings start on the hour and use fixed one-hour slots. A 30-minute booking or a 10:30 start is unavailable. Back-to-back bookings are allowed.
- LabLock records reserved time. It cannot tell whether someone arrived or used the GPU, so a no-show can leave a workstation reserved but idle.
- Another member can reserve a displayed slot before you confirm it.
- The administrator reservation list has no pagination.

## Future work

- Let labs choose shorter slots, such as 15 or 30 minutes, for equipment used in brief sessions.
- Email members when bookings are confirmed, changed or cancelled, and send reminders before the start time.
- Add check-in with a grace period. If a member misses it, automatically release the unused time and notify the next person on a waitlist.
- Add pagination to the administrator reservation list as booking history grows.
