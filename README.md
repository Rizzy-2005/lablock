# LabLock

**Know what's available. Reserve what you need.**

LabLock is a planned shared technical resource reservation and management platform for research laboratories, educational institutions and engineering workspaces.

**Status** — Requirements analysis and architectural planning. No application features have been implemented.

## Why LabLock?

Students and researchers running machine learning experiments often coordinate access to scarce GPU workstations through messages. It can be hard to tell when a machine will be free, and two people can plan around the same time. Administrators also need a reliable way to communicate downtime.

The goals are to make availability visible, prevent conflicting bookings and put unused hours back into circulation.

## Planned features

- Members will be able to sign in, search resources, filter by category and compare specifications and daily availability.
- Members will be able to reserve consecutive hourly slots across midnight, review history, cancel upcoming bookings and release active bookings early.
- Administrators will be able to manage resources and maintenance, review bookings and record reasons for cancellations.

## Proposed architecture

Two npm workspaces will share one repository. A React, TypeScript, Vite and Tailwind CSS client will call a Node.js and Express REST API. The TypeScript backend will organise features in a modular monolith, validate input with Zod and use Mongoose to store data in MongoDB Atlas. One Render web service will serve the compiled client and API.

See the [requirements and acceptance criteria](docs/requirements.md) and [architecture proposal](docs/architecture.md).
