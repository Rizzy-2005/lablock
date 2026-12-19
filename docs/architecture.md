# LabLock architecture

LabLock runs as one web service backed by MongoDB. The browser displays availability and collects the member's choice. Express decides whether the requested hours can be reserved.

```mermaid
flowchart LR
  Browser[Browser] -->|HTTPS| Proxy[Render proxy]
  Proxy --> Express
  subgraph Service[Node.js service]
    Express --> Assets[React build]
    Express --> API[REST API]
    API --> Sessions[express-session and connect-mongo]
    API --> Services[Auth, resources and reservations]
    Services --> Mongoose
  end
  Sessions --> DB[(MongoDB replica set)]
  Mongoose --> DB
```

## Deployment and health

In development, Vite serves React on port 5173 and forwards `/api` to Express on port 3000. In production, `npm run build` builds both workspaces and `npm start` runs Express in production mode. Express trusts one proxy hop, serves `client/dist` and returns the client entry point for HTML navigation to frontend routes. Unknown API paths return JSON errors.

Production requires a session secret and a MongoDB URI. The server connects before listening and exits with a non-zero status on initial connection failure. Development can start with a session secret alone. `GET /api/v1/health` reports process liveness. Use `GET /api/v1/health/ready` to check the database connection. Readiness does not test indexes or transactions.

## Identity and access

Registration creates a member. Administrators use a [provisioning script](local-setup.md). Passwords are hashed with bcrypt. Successful sign-in regenerates the session and saves the user ID and authentication time in MongoDB. If registration persists the account but the session fails, the client directs the user to sign in.

The browser holds a signed, HTTP-only `lablock.sid` cookie with SameSite=Lax and Secure in production. Protected requests load the current user and role. A missing or invalid authentication time or eight elapsed hours invalidates the session and clears the cookie. Activity cannot extend that deadline. Writes require a matching origin and the LabLock request header.

Members book for themselves. Administrators manage resources, view all reservations and can cancel upcoming bookings with a reason. Only the owner can release an active reservation. The API enforces roles and ownership independently of the UI.

## Data model

```mermaid
erDiagram
  USER ||--o{ SESSION : authenticates
  USER ||--o{ RESOURCE : creates
  USER ||--o{ RESERVATION : books
  RESOURCE ||--o{ RESERVATION : receives
  USER {
    ObjectId _id PK
    string email
    string role
  }
  SESSION {
    string _id PK
    string userId
    number authenticatedAt
  }
  RESOURCE {
    ObjectId _id PK
    ObjectId createdBy FK
    string operationalStatus
    number allocationRevision
  }
  RESERVATION {
    ObjectId _id PK
    ObjectId memberId FK
    ObjectId resourceId FK
    date startTime
    date endTime
    array occupiedSlots
    date cancelledAt
    date releasedAt
  }
```

The diagram shows selected fields. Session values belong to the session payload stored by `connect-mongo`, which reuses the Mongoose client.

## From availability to confirmation

1. The [booking policy](../server/src/config/booking.config.ts) uses Asia/Kolkata (UTC+05:30). Dates and hour boundaries follow IST. Timestamps are stored in UTC. For example, 10:00 IST is 04:30 UTC.
2. Availability checks each start against the current time, resource status, daily maintenance and both resource and member allocations. It looks beyond midnight to calculate valid durations. The seven-day window applies to starts, including today.
3. On confirmation the server validates the start and duration again. It derives the end and an array of one to five hourly starts in `[start, end)`. A booking can end at 08:00 or start at 10:00. No hour may overlap daily maintenance.
4. In a transaction, booking increments the operational resource's internal `allocationRevision` and inserts one reservation with all its hours. A failed insert rolls back both changes.

Two [unique multikey indexes](../server/src/db/models/reservation.model.ts) enforce the final decision. MongoDB indexes each array element with its associated ID.

| Index | Unique pair | Prevents |
| --- | --- | --- |
| `unique_resource_hour` | `resourceId`, `occupiedSlots` | Two bookings for one resource in the same hour |
| `unique_member_hour` | `memberId`, `occupiedSlots` | One member using two resources in the same hour |

Both indexes only include documents with an element at `occupiedSlots.0`. An empty array retains history without reserving hours. A duplicate allocation returns HTTP 409. Reservation routes check index creation and definitions on first use per database client and return 503 if the check fails. The database user needs permission to create and list indexes.

## Maintenance and lifecycle

Putting a resource under maintenance writes to the same resource document in a transaction and checks for active or upcoming reservations. Any such booking aborts the change. Concurrent transactions contend on that shared write. On retry, the losing operation sees the committed booking or maintenance status. This requires a transaction-capable MongoDB deployment.

The [reservation rules](../server/src/modules/reservations/reservation.rules.ts) derive upcoming, active and completed states from the clock. Cancellation and early release take precedence. Conditional updates prevent a second transition from overwriting the first.

- Cancelling an upcoming booking records the actor, time and any reason, then frees all hours in the same update.
- Releasing at 11:20 during a 10:00–14:00 booking records the release and frees 12:00 and 13:00. The partially used hour stays allocated. At exactly 11:00, that hour would also be freed.

Both actions preserve the original start and end. No background job advances reservation states.
