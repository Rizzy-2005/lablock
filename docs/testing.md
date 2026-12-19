# Testing LabLock

Run from the repository root after `npm ci`. Vitest runs the client and server suites. Supertest exercises Express. The database tests use temporary MongoDB instances managed by `mongodb-memory-server-core`. Reservation and resource tests use a replica set for transactions. No Atlas credentials are needed.

```bash
npm test
```

To narrow a run, choose one command.

```bash
npm test -w client
npm test -w server
npm test -w server -- tests/reservations.test.ts
```

The first run may download MongoDB. To use a compatible local installation, set `MONGOMS_SYSTEM_BINARY` to the full path to the `mongod` executable. The tests start their own processes.

## What the tests check

- [Client selection rules](../client/src/reservations/presentation.test.ts) cover invalidated selections, IST year rollover, highlighted hours and owner actions.
- [Health](../server/tests/health.test.ts) and [startup](../server/tests/startup.test.ts) distinguish liveness from readiness and exercise production configuration and connection failure with mocks.
- [Authentication](../server/tests/auth.test.ts) covers session expiry with controlled time, permissions, logout and failed session persistence after account creation.
- [Resources](../server/tests/resources.test.ts) cover catalogue filters, metadata validation and admin-only changes.
- [Scheduling](../server/tests/reservation.rules.test.ts) covers IST boundaries, maintenance, midnight and the final allowed start date.
- [Reservation integration](../server/tests/reservations.test.ts) checks indexes, ownership, history, cancellation, early release and stale availability.

## Concurrent requests

The integration suite sends requests together using `Promise.all`. It races members for one resource, two sessions for one member across resources, and partially overlapping intervals. Each pair must produce one 201 and one 409 with the expected conflict code. The test reads MongoDB to confirm that only the winning reservation and all its hours were stored.

A booking racing maintenance must leave either an operational resource with a booking or a resource under maintenance without one. Separate tests race repeated cancellations and releases.

## Local audit results

On 19 December 2026, the Windows run used Node.js 24.0.0, npm 11.3.0 and local MongoDB 8.0.12 via `MONGOMS_SYSTEM_BINARY`.

| Command | Result |
| --- | --- |
| `npm test` | 112 passed across seven files (9 client, 103 server) |
| `npm run typecheck` | Both workspaces passed |
| `npm run lint` | Passed with zero warnings |
| `npm run build` | Vite client and TypeScript server builds passed |
| `npm run format:check` | Passed for files covered by Prettier |

## Remaining checks

These are local checks. The client tests exercise logic without driving a browser. Paired requests test specific conflicts without measuring sustained load or replica failover. Prettier excludes Markdown and the docs directory.

Before submission, check the deployed site over HTTPS. Inspect the session cookie flags, reload a nested route and confirm logout. Use separate browser profiles for two members attempting the same slot, then cancel the winning booking and confirm it becomes available again. Check the booking grid and feedback on a narrow screen.
