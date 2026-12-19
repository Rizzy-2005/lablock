# LabLock Code0 activity log

I used the Code0 VS Code extension for four read-only reviews. Codex assisted with implementation and tests. The commit references below identify repository evidence. They do not establish when a review took place or who ran a manual check. See the [automated test results](testing.md) for the local audit.

## Activity 1 — Requirements and architecture review

### Objective

Identify where simultaneous booking requests could violate the scheduling rules.

### Code0 assistance

Code0 analysed the requirements and architecture documents,
focusing on reservation conflicts, maintenance transitions,
cancellation rules and resource availability.

### Key findings

- Simultaneous reservation requests could introduce race
  conditions without database-level protection.
- Maintenance operations could conflict with booking requests.
- Administrator cancellation permissions required clarification.
- Resource operational status and scheduling availability
  needed to remain separate concepts.

### Independent review

I evaluated these suggestions against the intended product
scope and considered scenarios involving overlapping bookings,
cancellation and maintenance.

The concurrency concerns were relevant because multiple users
could attempt to reserve the same resource simultaneously.

### Decisions

- Retain database-level reservation conflict protection.
- Restrict cancellation to upcoming reservations.
- Maintain separate operational and availability states.
- Keep scheduling policies centralised.
- Defer emergency maintenance overrides and advanced
  configuration management.

### Outcome

The first review was recorded in `443d245`. The [scheduling policy](../server/src/config/booking.config.ts) was added in `ca0df7f`. The reservation implementation in `938167d` separates operational status from availability and enforces hourly allocations with MongoDB indexes.

## Activity 2 — Application execution flow and deployment review

### Objective

Understand how the frontend, Express application and MongoDB
connection interact during development and production.

### Code0 assistance

Code0 traced the application startup process, Vite development
proxy, React health request, Express middleware, MongoDB
connection lifecycle and production static file serving.

### Findings

Code0 identified that an initial MongoDB connection failure
could leave the production application running without a
functional database.

It also highlighted that a successful liveness check does
not establish database connectivity.

### Independent verification

I launched the application locally, inspected its connectivity
indicator and verified that the database readiness endpoint
returned HTTP 200 after configuring MongoDB Atlas.

I reviewed the difference between the liveness and readiness
endpoints and examined the initial database connection error
handling.

### Decision

Adopt a fail-fast startup policy for production while retaining
the existing development behaviour.

Use the database readiness endpoint for deployment health
checks.

### Outcome

Commit `d4b5cdd` changed production startup to wait for MongoDB and exit on initial failure. The [startup tests](../server/tests/startup.test.ts) simulate a rejected connection and verify that the server never listens. The local HTTP 200 check used a working connection. No deliberate production outage test is recorded.

## Activity 3 — Authentication and session management review

### Objective

Review the authentication implementation to identify correctness
issues, security concerns and missing test scenarios before
extending the application.

### Code0 assistance

I used Code0 to trace the authentication workflow across the
React frontend, Express middleware, authentication controllers
and MongoDB session storage.

The review covered registration, login, session restoration,
role-based authorisation, logout and production cookie behaviour.

### Key findings

- The configured eight-hour session expiration could be extended
  on the server through session activity, including periodic
  authentication checks.
- Account creation could succeed even if automatic sign-in
  subsequently failed, resulting in misleading feedback.
- Production cookie behaviour required independent verification.
- Additional authentication failure scenarios could be tested.

### Independent review

I reviewed the distinction between cookie expiration, idle
timeout and absolute session expiration.

I also considered the registration failure scenario where
a user record is successfully created but session persistence
fails. Retrying registration in this situation would result
in a duplicate email error.

### Decisions

- Enforce an absolute eight-hour session lifetime on the server.
- Introduce explicit recovery handling when registration
  succeeds but automatic sign-in fails.
- Retain the existing session-based authentication architecture.
- Preserve the existing duplicate email response for usability,
  acknowledging the account enumeration trade-off.
- Add targeted automated tests for the identified failure cases.

### Outcome

Commit `e137b3e` added the server-side deadline and the sign-in recovery flow. The [authentication tests](../server/tests/auth.test.ts) use controlled time, simulate a failed session save and verify that the new member can still log in. A proxy test checks the Secure cookie flag. A deployed browser check remains undocumented.

## Activity 4 — Reservation concurrency and database consistency review

### Objective

Evaluate whether the reservation engine correctly handles
simultaneous booking requests, overlapping allocations,
maintenance transitions and reservation lifecycle operations.

### Code0 assistance

I used Code0 to trace the reservation workflow from API
validation through the service layer and MongoDB persistence.

The review examined compound unique multikey indexes,
transactional maintenance coordination, conditional lifecycle
updates and timezone calculations.

### Key findings

- The resource allocation index prevents overlapping
  reservations for the same resource.
- The member allocation index prevents simultaneous
  reservations across different resources.
- Partial indexes allow cancelled reservations to retain
  their historical records without blocking future bookings.
- A shared resource document write coordinates concurrent
  booking and maintenance operations.
- Additional integration tests could strengthen verification
  of cancellation, early release and concurrent rebooking.
- Lifecycle timing boundaries require explicit consideration.

### Decisions

Retain the existing database-level allocation constraints
and transactional coordination strategy.

Prioritise additional verification of slot reclamation
and lifecycle boundary conditions over introducing
additional infrastructure.

### Independent verification

The [integration tests](../server/tests/reservations.test.ts) in `09e4414` race conflicting requests and check both HTTP responses and database records. They cover overlapping bookings, maintenance, repeated cancellation and early release. These are automated checks. No manual result with two member accounts was recorded.

### Outcome

The review supported retaining the allocation indexes and shared resource update in `938167d`. The test commit predates the log entry in `e632634`, so the tests are supporting evidence for the design.

## Evidence limits

The original notes describe the review actions without dates or verbatim prompts. The deployed cookie check and the two-member browser exercise remain open. See the [manual checklist](testing.md#remaining-checks).
