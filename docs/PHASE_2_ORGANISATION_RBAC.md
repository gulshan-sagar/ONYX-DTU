# Phase 2: Organisation RBAC and Event API foundation

## Scope

This milestone adds server-side organisation membership enforcement and the first organisation-scoped event endpoints. It uses the existing `organisations`, `organisation_memberships`, and `events` tables. **No database migration is required.**

## Route protection

All routes are mounted below `/api/organisations` and use the organisation UUID in the URL. The middleware:

1. Requires a valid Better Auth session.
2. Loads the organisation and rejects missing or suspended organisations.
3. Looks up membership using both the route organisation ID and the authenticated session user ID.
4. Checks the role allowlist for the requested operation.
5. Makes the verified organisation and membership available to the handler.

The API never accepts a user ID from the request body to determine the caller's identity.

## Role matrix in this milestone

| Capability | Owner | Admin | Organiser | Referee | Volunteer | Participant |
|---|---:|---:|---:|---:|---:|---:|
| Read organisation details | Yes | Yes | Yes | Yes | Yes | Yes |
| Read event list | Yes | Yes | Yes | Yes | Yes | Yes |
| Create/edit/publish draft events | Yes | Yes | Yes | No | No | No |
| Delete draft events | Yes | Yes | No | No | No | No |
| Edit organisation branding | Yes | Yes | No | No | No | No |
| View member directory | Yes | Yes | No | No | No | No |
| Assign/remove non-owner members | Yes | Limited | No | No | No | No |
| Assign an owner / transfer ownership | Separate workflow required | No | No | No | No | No |

Admins cannot assign or modify other admin roles. Only an owner can appoint an admin. The owner membership cannot be changed or removed through these endpoints. A dedicated ownership-transfer workflow is intentionally not included yet.

## API endpoints

- `GET /api/organisations/:organisationId`
- `PATCH /api/organisations/:organisationId`
- `GET /api/organisations/:organisationId/members`
- `PATCH /api/organisations/:organisationId/members/:membershipId/role`
- `DELETE /api/organisations/:organisationId/members/:membershipId`
- `GET /api/organisations/:organisationId/events`
- `POST /api/organisations/:organisationId/events`
- `PATCH /api/organisations/:organisationId/events/:eventId`
- `POST /api/organisations/:organisationId/events/:eventId/publish`
- `DELETE /api/organisations/:organisationId/events/:eventId`

Event reads and writes are always scoped to the organisation resolved by the membership middleware. Events are created as drafts. In this milestone, only drafts can be edited or deleted; publishing is an explicit action and published events become read-only through these endpoints.

## Important limitations

- Invitations and membership creation are not implemented in this milestone.
- Ownership transfer is not implemented.
- Custom `permissions` overrides are stored in the schema but are not interpreted yet; this milestone uses the role allowlists above.
- Audit-log persistence is not yet implemented.
- Event registration, tournament, fixture, scheduling, and check-in workflows remain future milestones.

## Local verification

From the repository root:

```powershell
pnpm --filter @onyx/api typecheck
pnpm --filter @onyx/api test
pnpm --filter @onyx/api build
```

Then start the API and verify the routes using an authenticated browser session. Use the organisation UUID returned by `GET /api/me` under `memberships[0].organisationId`; do not use the slug in the route parameter.
