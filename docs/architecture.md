# LabLock architecture proposal

The workspace, authentication and resource management are implemented. Reservation designs remain proposals. The [requirements](requirements.md) define product behaviour.

## Resource management

The React forms and API share a browser-safe Zod contract in `server/src/shared/resource.ts`. The resource repository maintains a unique name key using lowercase and collapsed whitespace. Authenticated catalogue reads support literal name and location search with `search`, exact `category` and `status` filters and stable name ordering. The overview derives counts and recent additions from the same list.

Only administrators can create resources or edit metadata. The status service coordinates a separate conditional update so repeated transitions return 409. Entering maintenance requires a trimmed reason and restoring operation clears it. The reservation checks described below remain future work.

## System design

Use a feature-based modular monolith. One application keeps booking and maintenance workflows together and simplifies deployment for one developer. Client and API releases will be coupled. Separate services would add coordination costs without a current need.

```mermaid
flowchart LR
  Browser[Browser] -->|HTTPS| Web
  subgraph Render
    Web[Express web service] --> Assets[Compiled React assets]
    Web --> API[REST API]
  end
  API -->|Mongoose| DB[(MongoDB Atlas)]
  Web -->|Sessions| DB
```

Use one Git and GitHub repository with npm workspaces, strict TypeScript, ESLint and Prettier. The trees describe possible destinations. Create each file only when it has a concrete responsibility.

```text
lablock/
  client/
  server/
  docs/
  AGENTS.md
  README.md
  .gitignore
  package.json
  package-lock.json
```

## Backend

Plan Node.js and Express.js with Mongoose for persistence and Zod for runtime input checks. TypeScript alone cannot validate incoming JSON.

```text
server/
  src/
    config/
      env.ts
      booking.config.ts

    db/
      connection.ts
      seed.ts
      models/
        user.model.ts
        resource.model.ts
        reservation.model.ts

    modules/
      auth/
        auth.routes.ts
        auth.controller.ts
        auth.service.ts
        auth.schema.ts

      users/
        user.routes.ts
        user.controller.ts
        user.service.ts
        user.repository.ts
        user.schema.ts

      resources/
        resource.routes.ts
        resource.controller.ts
        resource.service.ts
        resource.repository.ts
        resource.schema.ts

      reservations/
        reservation.routes.ts
        reservation.controller.ts
        reservation.service.ts
        reservation.repository.ts
        reservation.schema.ts
        reservation.rules.ts

    middleware/
      authenticate.ts
      authorize.ts
      validate.ts
      errorHandler.ts

    utils/
      AppError.ts

    app.ts
    server.ts

  tests/
    unit/
    integration/

  .env.example
  package.json
  tsconfig.json
```

```mermaid
flowchart TD
  Route --> Guards[Authenticate and authorise where required]
  Guards --> Validate[Validate request]
  Validate --> Controller
  Controller --> Service
  Service --> Rules[Domain rules]
  Service --> Repository --> DB[(MongoDB)]
  Controller --> Response[HTTP response]
  Guards -->|Failure| Error[Central error handler]
  Validate -->|Failure| Error
  Controller -->|Propagated failure| Error
  Error --> Response
```

- Routes define endpoints, attach shared middleware and delegate to controllers. Zod schemas check bodies, query strings and route parameters, produce predictable field errors and supply inferred types where practical.
- Thin controllers pass validated data and actor identity to services and format HTTP responses. Services enforce domain and ownership rules and coordinate multi-entity workflows.
- Repositories encapsulate Mongoose queries, atomic writes and transaction participation. Keep Express objects out of repositories and services. Reuse the user repository for authentication. Omit layers with no useful job.
- Models in `db/models/` define document shapes, persistence constraints and indexes. Configuration validates environment variables and centralises scheduling policy.
- Prefer pure reservation rules for duration, operating hours, maintenance boundaries, midnight handling, slot generation and state calculations. Pass time explicitly for repeatable tests.
- Separate Express setup in `app.ts` from database connection and listening on the configured port in `server.ts`. Supertest can then exercise the app without production startup.

## Frontend

```text
client/
  src/
    app/
    components/
      ui/
      layout/
    features/
      auth/
      resources/
      reservations/
      admin/
    services/
    hooks/
    types/
    utils/
    main.tsx
```

Use Vite to build React with Tailwind CSS and React Router. Each feature can own pages, components, API functions, hooks and types. Share reusable UI and layouts. Centralise relative URLs, cookie handling and error parsing in a native Fetch API wrapper. Prefer local state and hooks, with context for shared session information. Defer extra state libraries until needed.

Plan responsive mobile and desktop views with labelled forms, keyboard slot selection, visible focus and clear loading, empty, error and success feedback. Refresh availability after a conflict.

## Data model

```mermaid
erDiagram
  USER ||--o{ RESERVATION : makes
  RESOURCE ||--o{ RESERVATION : receives
```

All entities would have creation and update timestamps.

| Entity | Preliminary fields |
| --- | --- |
| User | Name, unique normalised email, password hash, role |
| Resource | Name, category, description, technical specifications, location, operational status, maintenance reason |
| Reservation | Member and resource references, original scheduled start and end, occupied hourly timestamps, cancellation time, actor and reason when applicable, actual release time and any necessary event metadata |

## Sessions and access

Public registration accepts only name, email and password. The server hashes passwords with bcrypt at cost 12 and creates members. A unique index enforces normalised email uniqueness. The [administrator command](../README.md#create-an-administrator) creates new accounts explicitly and refuses duplicate emails.

Registration and login regenerate the session ID and store the user ID, authentication timestamp and cookie metadata in MongoDB. Protected requests expire exactly eight hours after authentication, regardless of activity. Missing or invalid timestamps require a fresh sign-in. The signed session cookie is HttpOnly, SameSite=Lax and Secure in production. Express trusts one production proxy hop. Logout destroys the session and clears the cookie.

If registration creates the account but automatic sign-in fails, the API returns 201 with `accountCreated: true` and `signInRequired: true` in the data envelope. The client displays the recovery message on the login page.

Protected routes retrieve the current role from MongoDB. Authentication writes require an exact Origin match and a custom request header. Vite preserves Host for these checks. Keep GET requests read-only and apply the same protections to future writes. Verify reservation ownership in services when introduced.

## Preliminary REST contract

Use relative paths under `/api/v1`.

| Method and path | Purpose |
| --- | --- |
| POST /auth/register | Register a member and sign in |
| POST /auth/login | Sign in |
| GET /auth/me | Read the current identity |
| POST /auth/logout | End the current session |
| GET, POST /resources | Search or filter by category, create as administrator |
| GET, PATCH /resources/:id | Inspect details, edit as administrator |
| PATCH /resources/:id/status | Enter maintenance or restore service as administrator |
| GET /resources/:id/availability | Fetch hourly availability by local date |
| GET, POST /reservations | List own bookings or all with admin rights, create a booking as a member |
| POST /reservations/:id/cancellation | Cancel with ownership or administrator checks |
| POST /reservations/:id/release | Release an active booking as its owner |

Return a data envelope for 200 reads and updates or 201 creations. Logout returns 200 with null data. Central middleware would return an error object with a stable code, safe message and optional field details. Never expose stack traces or raw database errors to production clients.

| HTTP | Example response guidance |
| --- | --- |
| 400 | Correct invalid fields, duration or daily maintenance overlap. |
| 401 | Sign in again or check credentials. |
| 403 | You lack permission for this operation. |
| 404 | Resource, reservation or API route does not exist. |
| 409 | Refresh conflicting slots, review an invalid state transition, resolve outstanding bookings or choose another resource during maintenance. For duplicate email, suggest signing in or using a different address. |
| 500 | Unexpected failure. Show a safe retry message and log sanitised diagnostics. |

## Booking and lifecycle

The client would submit resource, start date, start time and duration. Derive member identity from the session. Apply the [booking rules](requirements.md#booking-rules) in Asia/Kolkata. Check an on-hour start from today through six days ahead, reject past times and require 1–5 whole hours. Calculate the end server-side. Check the full half-open interval against operating hours and daily [08:00, 10:00) downtime. Allow rollover beyond the last start date.

Verify operational status, generate consecutive hourly starts and check both member and resource constraints. Attempt an atomic save even after a favourable availability check, since another request could have claimed an hour meanwhile.

For 10:00 PM to 1:00 AM, the local starts are 22:00 and 23:00 on the selected date and 00:00 on the next date. Store them as 16:30, 17:30 and 18:30 UTC on the selected date. The exclusive end is 19:30 UTC. Generate local boundaries before conversion to avoid rounding away the half-hour offset.

```mermaid
stateDiagram-v2
  [*] --> Upcoming
  Upcoming --> Active : Start reached
  Upcoming --> Cancelled : Cancel
  Active --> Completed : End reached
  Active --> ReleasedEarly : Release
  ReleasedEarly : Released early
  Completed --> [*]
  Cancelled --> [*]
  ReleasedEarly --> [*]
```

Read cancellation and release events first, then derive time-based states from the original interval and current time. This avoids a status-update job. Use conditional updates to reject competing terminal transitions.

### Proposed database constraints

Evaluate two unique compound multikey indexes on reservations, each pairing a scalar reference with the same array of UTC Date values.

- `(resourceId, occupiedSlots)` would prohibit different documents claiming the same resource-hour.
- `(memberId, occupiedSlots)` would prohibit the same member claiming an hour across resources.

Generate distinct slots server-side because uniqueness across documents does not validate elements within one array. A conflicting key on either index should reject the whole insert. Map recognised booking duplicate keys to 409 and distinguish the email index separately.

On cancellation clear the allocation array and record the event in one update. On early release keep starts before the release instant and remove starts at or after it. At 11:20 the 11:00 slot stays occupied and 12:00 can reopen. Preserve scheduled endpoints and event history independently.

Evaluate a partial filter requiring `occupiedSlots.0` to exist on both indexes to exclude empty or missing arrays. Enforce a valid nonempty array on new bookings. Verify filter support, empty-array behaviour and multikey uniqueness on the target MongoDB version. Explicitly create indexes before accepting bookings and inspect their keys, uniqueness and filters. Test repeated cancellations and rebooking against a real database. This design remains unverified.

### Maintenance consistency

A booking could read an operational resource while an administrator sees no reservations. Independent writes could then commit both maintenance and a booking. Slot indexes alone cannot detect that conflict.

Propose a transaction for each workflow. First conditionally update the same operational resource document, incrementing a revision to force a real write. Booking would then check constraints and insert. Maintenance would check the reason and look for unresolved active or future bookings before changing status. Abort on failed checks. Whichever transaction loses a write conflict must retry the whole decision against fresh data within bounded retries. Handle uncertain commit results through the driver.

This adds contention even for different hours on one resource. Verify Atlas transaction support, session propagation to all queries, rollback, retry behaviour and both race orderings before relying on it.

## Delivery and verification

During development, proxy relative API traffic from Vite to Express. For production compile the frontend and serve assets from Express on one Render web service. Mount API routes and an API 404 handler before any React Router fallback. Serve the application shell only for frontend navigation requests. Keep application and session data in Atlas and supply configuration through environment variables.

Deploy a minimal working application early once available. At final deployment verify deep links, API 404s, secure sessions, database connectivity, indexes and booking workflows.

- Use Vitest with a fixed clock for the requirements examples, horizon rollover, exact release boundaries and state transitions.
- Use Supertest with an isolated transaction-capable MongoDB database for validation, session rotation, logout, CSRF, permissions, ownership and conflicts. Race duplicate requests, shared resources, shared members and maintenance. Assert persisted records as well as HTTP outcomes.
- Check responsive layouts, keyboard navigation, feedback and recovery manually. Run type checks, lint and builds as tooling becomes available.

## Open decisions

Confirm whether administrators may cancel active bookings and how to account for elapsed time. Decide whether duplicate retries need idempotent responses beyond a conflict. Validate the partial indexes and transaction strategy experimentally.
