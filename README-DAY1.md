# ONYX Day 1 Patch: Registration & Tournament Foundations

This patch extends the existing Phase 2 project. It does not replace authentication, organisations, events, or RBAC.

## Included

- Tournament schema for Tekken 7, EA SPORTS FC 26 and Mortal Kombat 1.
- Single elimination and round robin format values.
- Individual and team entry types.
- Team creation and captain-managed team membership.
- Tournament creation and listing under an organisation.
- Authenticated individual/team registration.
- Database uniqueness constraints against duplicate entries.
- Row-locking around capacity checks; excess entries are waitlisted.
- Admin/organiser registration listing.
- Input-validation unit tests.
- SQL migration `0002_tournament_registration_foundation.sql`.

## Important behavior and assumptions

1. Public registration requires a signed-in ONYX account.
2. A participant must be an active member of the relevant organisation to create/join a team. Individual registration does not require an organisation membership.
3. Only a team captain can register their team.
4. Team members must be organisation members. Team size is checked when the captain registers the team.
5. Tournament capacity counts registrations, not individual players within teams.
6. A tournament can be created in `draft` or directly in `registration_open`.
7. A tournament must reference a published/active event belonging to the same organisation.
8. Registration status is `confirmed` until capacity is reached, then `waitlisted`.
9. This is Day 1 backend scope. Public tournament browsing, cancellation/waitlist promotion, participant-facing UI, fixture generation and scoring are later deliverables.

## Files

Copy the files in this patch into the matching paths in the project root, overwriting only the listed files.

## Apply

1. Make a backup/commit of the current project first.
2. Extract this patch into the existing project root and allow the listed files to merge/overwrite.
3. From the project root run:

```powershell
pnpm --filter @onyx/db typecheck
pnpm --filter @onyx/api typecheck
pnpm --filter @onyx/api test
pnpm --filter @onyx/api build
```

4. If those pass, run the migration:

```powershell
pnpm --filter @onyx/db db:migrate
```

5. Verify database migration:

```powershell
pnpm --filter @onyx/db db:studio
```

Confirm these tables exist:
- teams
- team_members
- tournaments
- tournament_registrations

6. Restart the API only after the migration has completed, if it is already running.

## API endpoints

All IDs below are UUIDs except Better Auth user IDs.

### Create a team
`POST /api/organisations/:organisationId/teams`

```json
{
  "name": "ONYX Alpha",
  "tag": "ALPHA"
}
```

The authenticated organisation member becomes captain and is automatically added as a team member.

### Add a team member
`POST /api/organisations/:organisationId/teams/:teamId/members`

```json
{
  "userId": "existing-better-auth-user-id"
}
```

Only the captain can add members. The target user must already have an active membership in the same organisation.

### Create a tournament
`POST /api/organisations/:organisationId/tournaments`

```json
{
  "eventId": "published-event-uuid",
  "name": "ONYX Tekken 7 Championship",
  "game": "tekken7",
  "format": "single_elimination",
  "entryType": "individual",
  "capacity": 32,
  "status": "registration_open"
}
```

Allowed games:
- `tekken7`
- `fc26`
- `mortal_kombat1`

Allowed formats:
- `single_elimination`
- `round_robin`

Allowed entry types:
- `individual`
- `team`

For a team tournament, include `minTeamSize` and `maxTeamSize` (defaults 2 and 5).

### List organisation tournaments
`GET /api/organisations/:organisationId/tournaments`

Requires organisation membership.

### Register current user for an individual tournament
`POST /api/organisations/:organisationId/tournaments/:tournamentId/register`

```json
{}
```

### Register a team
`POST /api/organisations/:organisationId/tournaments/:tournamentId/register`

```json
{
  "teamId": "team-uuid"
}
```

The caller must be the team's captain.

### List tournament registrations
`GET /api/organisations/:organisationId/tournaments/:tournamentId/registrations`

Requires owner, admin or organiser role. Participant account IDs are not returned in this listing.

## Status codes

- `201`: successful creation/registration.
- `202`: registration waitlisted because capacity is full.
- `400`: invalid request.
- `401`: no authenticated session.
- `403`: authenticated user lacks the required role or is not team captain.
- `404`: resource not found in the requested organisation.
- `409`: closed registration, duplicate registration, or conflicting state.

## Do not

- Do not run `db:generate` after manually applying this migration; it can create a duplicate migration.
- Do not delete existing migrations.
- Do not paste `.env` contents into chat or include them in ZIP files.
- Do not delete the existing test organisation or existing test events as part of this patch.
