# REST API

All paths below start with `/api/v1`. Send JSON with `Content-Type: application/json`. For POST and PATCH requests, send `X-LabLock: 1` and an `Origin` matching the request scheme and host. Keep the `lablock.sid` session cookie after sign-in.

Successful responses use `{ "success": true, "data": ... }`. The tables describe `data`. Success is HTTP 200 unless marked 201. Errors use `{ "success": false, "error": { "code": "...", "message": "..." } }` and may include `error.field`. IDs are 24 hexadecimal characters.

## Health and authentication

| Method and path | Input | Result |
| --- | --- | --- |
| GET `/health` | Public | `status: "ok"` |
| GET `/health/ready` | Public | `status: "ready"` or 503 `NOT_READY` |
| POST `/auth/register` | Public, `{ "name": "...", "email": "...", "password": "..." }` | 201 with `user` for a new member |
| POST `/auth/login` | Public, `{ "email": "...", "password": "..." }` | `user` and a fresh session |
| GET `/auth/me` | Signed in | Current `user` |
| POST `/auth/logout` | `{}` | Clears the session, returns `null` |

A user has `id`, `name`, `email` and `role`. Registration requires a name of 1–80 characters, a valid email up to 254 characters and a nonblank password of at least 12 characters and at most 72 UTF-8 bytes. Registration and login share a limit of 15 attempts per IP per 15 minutes per server process.

If the account was created but session storage failed, registration still returns 201. When `data.accountCreated` and `data.signInRequired` are true, display `data.message` and direct the user to login. Retrying registration will hit the duplicate email check.

## Resources

| Method and path | Access | Input and result |
| --- | --- | --- |
| GET `/resources` | Signed in | Optional query parameters `search` (name or location), `category`, `status`. Returns `resources`. |
| GET `/resources/:id` | Signed in | Returns `resource`. |
| POST `/resources` | Admin | Metadata below. Returns 201 with `resource`. |
| PATCH `/resources/:id` | Admin | Any nonempty subset of metadata. Returns `resource`. |
| PATCH `/resources/:id/status` | Admin | Status change below. Returns `resource`. |
| GET `/resources/:id/availability?date=YYYY-MM-DD` | Signed in | Required IST date within the seven-day window. Returns policy, resource status and 24 hourly slots. |

Example creation body

```json
{
  "name": "Compute 02",
  "category": "GPU Workstation",
  "description": "Shared training machine",
  "location": "Lab B",
  "specifications": [{ "label": "Memory", "value": "64 GB" }]
}
```

Only `specifications` is optional. Supply at most 16 label/value pairs. Categories are GPU Workstation, Workstation, Embedded Device, Testing Device, Laboratory Equipment, Meeting Room and Other.

Send `{ "operationalStatus": "maintenance", "maintenanceReason": "Fan replacement" }` or `{ "operationalStatus": "operational" }`. A maintenance reason must contain 1–400 characters. Active or upcoming reservations block entry into maintenance.

Each availability slot contains `startTime`, `endTime`, `reason` (null when available) and `validDurations` in hours. Use a returned start time and duration when booking.

## Reservations

| Method and path | Access | Input and result |
| --- | --- | --- |
| POST `/reservations` | Member | Body below. Returns 201 with `reservation`. |
| GET `/reservations/mine` | Signed in | Own `reservations`. |
| GET `/admin/reservations` | Admin | All matching `reservations`. |
| GET `/reservations/:id` | Owner or admin | Returns `reservation`. |
| PATCH `/reservations/:id/cancel` | Owner or admin, upcoming only | `{}` or `{ "cancellationReason": "Equipment repair" }`. A reason is required when cancelling another member's booking. Returns `reservation`. |
| PATCH `/reservations/:id/release` | Owner, active only | `{}`. Returns `reservation`. |

Replace the sample ID and timestamp with an available slot. Use ISO 8601 with `Z` or an explicit offset. The server takes the member from the session and calculates the end time.

```json
{
  "resourceId": "507f1f77bcf86cd799439011",
  "startTime": "2031-01-04T10:00:00+05:30",
  "durationHours": 2,
  "purpose": "Model training"
}
```

Duration is an integer from 1 to 5. Optional purpose and supplied cancellation reasons must contain 1–500 characters. Both lists accept `resourceId`, `date` (scheduled interval overlaps that IST day) and `status` (`upcoming`, `active`, `completed`, `cancelled`, `released_early`). The admin list also accepts `memberId`.

## Handling failures

Invalid input returns 400, expired or missing authentication 401, denied access or origin 403, missing records 404 and rate limits 429. For 409 `RESOURCE_SLOT_CONFLICT` or `MEMBER_SLOT_CONFLICT`, refresh availability. A 409 can also indicate a duplicate record, blocked maintenance or an invalid lifecycle change. A 503 `INDEXES_NOT_READY` means the allocation indexes could not be confirmed.
