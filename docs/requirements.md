# LabLock requirements

## Problem statement

Shared technical resources including GPU workstations,
development devices and laboratory equipment are frequently
managed through informal communication.

Students, researchers and engineers struggle to determine
when resources are available, coordinate usage, avoid scheduling
conflicts and identify when occupied resources will become
available again.

Administrative teams also lack a centralised mechanism for
managing resource availability, maintenance and reservations.

## Motivation and objectives

A student planning a machine learning experiment needs consecutive hours on a shared GPU workstation. Finishing early should let someone else use the remaining hours. LabLock aims to provide a central place to discover equipment, prevent booking conflicts, manage reservations and coordinate downtime.

## Target users and role permissions

Students, researchers and engineers use the member role. Laboratory administrators manage inventory and operations. The roles have separate permissions.

| Action | Member | Administrator |
| --- | --- | --- |
| Log in and out | Yes | Yes |
| Search catalogue and inspect availability | Yes | Yes |
| Select and reserve slots | For self | No |
| View upcoming, active and historical bookings | Own | All resources and members |
| Cancel | Own upcoming | Upcoming with a recorded reason |
| Release early | Own active | No |
| Create or edit resources and specifications | No | Yes |
| Enable maintenance or restore service | No | Yes |

Public registration always creates a member. Administrators are created with the [provisioning script](local-setup.md). Sessions expire eight hours after authentication.

## Implemented features

- **FR-01** Registration, login and logout
- **FR-02** Session-based authentication
- **FR-03** Role-based authorisation
- **FR-04** Resource creation and editing by administrators
- **FR-05** Resource catalogue
- **FR-06** Resource search by name or location and filtering by category and operational status
- **FR-07** Resource details and technical specifications
- **FR-08** Date-based availability
- **FR-09** Interactive hourly slot selection and next available start for the selected duration
- **FR-10** Conflict-free reservations
- **FR-11** Cross-midnight reservations
- **FR-12** Personal reservation management and history
- **FR-13** Reservation cancellation
- **FR-14** Early release of active reservations
- **FR-15** Administrative reservation oversight
- **FR-16** Resource maintenance management
- **FR-17** Responsive mobile and desktop interfaces
- **FR-18** Meaningful loading, empty, success and error states

## Booking rules

- One organisation.
- One simultaneous allocation per resource.
- Fixed one-hour reservation slots.
- Minimum booking duration of one hour.
- Maximum booking duration of five consecutive hours.
- Reservations must start exactly on the hour.
- Reservations must end exactly on the hour.
- Booking start dates may be selected from seven calendar days including today.
- A reservation starting on the final permitted booking date may extend into the following date if all other booking constraints are satisfied.
- Operating hours are from 10:00 AM until 8:00 AM the following day.
- The daily scheduled maintenance window is from 8:00 AM to 10:00 AM.
- Business timezone is Asia/Kolkata.
- Store reservation timestamps in UTC.
- Perform scheduling decisions using the business timezone.
- Reservations crossing midnight are permitted.
- Consecutive occupied slots only.
- No overlapping reservations for a resource.
- No overlapping reservations for an individual member, including reservations across different resources.
- Adjacent reservations are allowed.
- Past time slots cannot be reserved.
- Reservations ending exactly at 8:00 AM are permitted.
- Reservations starting exactly at 10:00 AM are permitted.
- Reservations overlapping any portion of the daily maintenance window are prohibited.
- Reservation start and end times must be validated by the backend.
- The user selects a start date, start time and duration.
- The backend calculates the authoritative end timestamp.
- Scheduling rules are centralised in [the reservation policy](../server/src/config/booking.config.ts).
- Reservation correctness must be maintained when multiple users submit simultaneous booking requests.

Treat reservation intervals as half-open intervals [start, end)
so that adjacent reservations do not conflict.

### Examples in local time

Assume availability, horizon and current-time checks otherwise pass. Paired examples share a resource or member.

| Request | Expected | Reason |
| --- | --- | --- |
| 10:00 AM–11:00 AM | Valid | Minimum |
| 10:00 AM–3:00 PM | Valid | Maximum |
| 10:00 AM–4:00 PM | Invalid | Six hours |
| 11:00 PM–3:00 AM next day | Valid | Four consecutive hours |
| 3:00 AM–8:00 AM | Valid | Ends at maintenance |
| 6:00 AM–9:00 AM | Invalid | Enters maintenance |
| 9:00 AM–11:00 AM | Invalid | Starts in maintenance |
| 10:30 AM–12:30 PM | Invalid | Off the hour |
| 10:00–12:00 and 12:00–13:00 | Valid | Adjacent |
| 10:00–12:00 and 11:00–13:00 | Invalid | Shared hour |

## Reservation lifecycle

Show **Cancelled** or **Released early** when the corresponding event exists. Otherwise derive **Upcoming** before start, **Active** from start until just before end, and **Completed** at or after end. No background job is needed solely for these changes. Completed, cancelled and released records are terminal.

- Members may cancel their own upcoming reservations.
- Members cannot cancel another member's reservation.
- Members may release their own active reservation early.
- Completed reservations cannot be cancelled or released.
- Cancelled reservations must stop blocking future slots.
- Early release should make remaining full hourly slots available for subsequent reservations.
- The current partially occupied hourly slot must not become bookable retrospectively.
- Preserve the original scheduled start and end timestamps.
- Record cancellation and actual release timestamps where applicable.
- Preserve historical reservation information.

## Maintenance and availability

### Scheduled maintenance

- Applies to all resources.
- Occurs daily between 8:00 AM and 10:00 AM.
- Is enforced by the reservation policy.
- Does not require manual daily administrator intervention.

### Resource-specific maintenance

- Only administrators can change operational status.
- Maintenance requires a non-empty reason.
- Maintenance blocks new reservations.
- The change takes effect immediately. Active or upcoming reservations block it until they are resolved.
- Entering maintenance must not silently delete or cancel existing reservations.
- Restoring a resource to operational status makes it eligible for reservations subject to scheduling rules.

Operational status and reservation availability are separate
concepts.

A resource may be operational while currently reserved.

A resource may be operational and unreserved while still
being unavailable due to scheduled maintenance.

Avoid storing a permanent available or occupied flag when
availability can be calculated from reservation data and
scheduling policies.

## User stories and acceptance criteria

| Story | Observable acceptance criteria |
| --- | --- |
| As a member I want secure access. | A supplied admin role cannot elevate an account. After logout the old session cannot read history. |
| As a member I want to find suitable equipment. | Search and category filters apply together. No matches show an empty state. Opening a result shows specifications and changing the date refreshes slots. |
| As a member I want to reserve overnight. | On day seven, 23:00 for four hours ends at 03:00 next day and blocks hours on both dates. Starting on day eight fails. Zero, fractional, negative, six-hour and past requests fail without writes. |
| As a member I need a reliable confirmation. | Race two eligible members for one slot, repeat a submission, then race one member across two resources for the same hour. Each pair produces exactly one booking. Adjacent requests can both succeed. |
| As a member I want to change my plans. | Cancelling a future booking permits immediate rebooking and preserves the original record. Releasing 10:00–14:00 at 11:20 frees 12:00 and 13:00 only. Another member cannot perform either action. Both actions fail after completion. |
| As an administrator I need accountable oversight. | A member cannot edit equipment. A reasonless admin cancellation fails. Cancelling an upcoming booking with a reason retains the reason in history. |
| As an administrator I want safe downtime. | Blank reasons fail. A booking racing maintenance can succeed only if maintenance fails, and vice versa. Existing bookings survive rejected maintenance. While under maintenance all bookings fail. After restoration the daily window still applies. |

## Non-functional requirements

- **NFR-01** Hash passwords, protect cookies and exclude credentials and session identifiers from logs and public responses.
- **NFR-02** Verify sessions, roles and ownership on every protected operation, including direct API requests.
- **NFR-03** Enforce consistency under concurrent writes. Failed operations must leave no partial allocation or lost history.
- **NFR-04** Keep policies configurable in one place and scheduling functions testable with a controlled clock.
- **NFR-05** Validate external inputs at runtime. Return actionable errors without internal details.
- **NFR-06** Keep forms and slot selection usable on small and large screens, with labels, keyboard access, visible focus and text cues beyond colour.
- **NFR-07** Show pending actions, prevent accidental repeat submissions and explain how to recover from stale availability.

## Future enhancements

- Allow labs to configure shorter booking intervals, such as 15 or 30 minutes.
- Send email confirmations, reminders and cancellation notices.
- Introduce check-in and a grace period for missed reservations. Release unused time after a no-show and notify waitlisted members.
- Paginate the administrator reservation list.

Other possibilities include suggestions across resources, resource archiving, utilisation analytics, hardware monitoring, recurring bookings, multiple organisations and resource-specific operating schedules.
