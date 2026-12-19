# Working on LabLock

LabLock will manage shared technical resource reservations. The proposed npm workspaces pair React, Vite, Tailwind CSS and React Router with a Node.js, Express, Zod and Mongoose API backed by MongoDB Atlas. Both use TypeScript. Plan Vitest and Supertest for verification.

## General development

Read the [requirements](docs/requirements.md) and [architecture](docs/architecture.md) before significant changes.

- Inspect relevant existing code before modifying it.
- Explain important implementation and architectural decisions.
- Implement one requested task at a time.
- Avoid unrelated refactoring.
- Preserve existing functionality unless explicitly asked to change it.
- Keep solutions proportionate to a small individual project.
- Prefer readable code over clever code.
- Avoid unnecessary dependencies and abstractions.
- Do not introduce additional frameworks without justification.

## TypeScript and code quality

- Use strict TypeScript.
- Avoid unnecessary any types.
- Prefer meaningful names.
- Keep functions focused and maintainable.
- Avoid duplicated business logic.
- Follow existing ESLint and Prettier conventions.
- Avoid unnecessary comments that merely repeat the code.
- Explain non-obvious business rules and design decisions.

## Backend architecture

- Follow the feature-based modular monolith architecture.
- Keep routes, controllers, services, repositories, validation schemas and models appropriately separated.
- Keep controllers thin.
- Keep business logic independently testable.
- Keep database queries inside repositories where applicable.
- Keep Mongoose models inside db/models/.
- Keep Express-specific objects out of service and repository layers.
- Centralise environment configuration and booking policies.
- Reuse existing modules and utilities where appropriate.
- Avoid empty architectural layers.

## Security and validation

- Validate external input at runtime using Zod.
- Enforce authentication and authorisation on the server.
- Verify resource and reservation ownership.
- Never trust client-provided roles or availability decisions.
- Never expose password hashes or sensitive session data.
- Never commit secrets or real credentials.
- Use environment variables for sensitive configuration.
- Do not weaken validation or security to make tests pass.

## Reservation business logic

- Follow the booking policies defined in docs/requirements.md.
- Use UTC for persisted timestamps.
- Use Asia/Kolkata for business-time calculations.
- Support cross-midnight reservations.
- Enforce maintenance constraints.
- Prevent resource and member booking conflicts.
- Consider concurrent requests when implementing reservation and maintenance operations.
- Preserve historical reservation information.
- Do not duplicate scheduling rules across multiple files.

## Frontend

- Use reusable React components.
- Separate API communication from presentation logic.
- Consider responsive design and accessibility.
- Support mobile and desktop layouts.
- Provide appropriate loading, empty, error and success states.
- Keep forms understandable and provide useful validation feedback.

## Testing and verification

- Add tests for important business rules.
- Include relevant boundary conditions and failure cases.
- Test API behaviour and database constraints where applicable.
- Run relevant type checks, linting, builds and tests when available.
- Never claim tests passed unless actually executed.
- Clearly identify checks that could not be performed.
- Never fabricate Code0 development activities.

## Git and documentation

- Do not commit or push changes unless explicitly requested.
- Do not create branches unless explicitly requested.
- Prefer small, meaningful and logically grouped changes.
- Preserve unrelated user modifications.
- Keep documentation consistent with implemented behaviour.
- Clearly distinguish planned functionality from completed functionality.

## Task completion

At the end of every task:

- Summarise files created or modified.
- Explain important implementation decisions.
- Describe verification performed and actual results.
- Identify assumptions and limitations.
- Identify remaining work.
- Suggest a meaningful commit message where appropriate, without executing the commit.
