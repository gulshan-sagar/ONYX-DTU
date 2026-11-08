# Phase 2.1 dashboard interactions

This update makes the existing dashboard controls interactive without pretending that unfinished business modules are complete.

## Working interactions

- Sidebar navigation switches between the overview and module landing pages.
- Mobile navigation opens and closes with a backdrop.
- The organisation switcher explains the current membership state and links to Team & permissions.
- The account avatar opens a menu with profile, settings and sign-out actions.
- The sidebar player row opens the profile editor.
- Profile edits are saved through `PATCH /api/me/profile`.
- Search filters the available workspace pages and navigates to the selected page.
- Notifications open an honest empty state.
- Overview metrics and event links navigate to their related modules.
- Create event opens a clear module-status dialog. It does not claim to create an event before the event API exists.
- Sign-out uses Better Auth's `authClient.signOut()`.

## Intentionally not implemented yet

Events, tournaments, organisation-wide player directory, matches, stations, analytics, organisation settings, invitations and role administration still need their own API, validation, database rules and tests. Their pages now explain their current status rather than showing dead links or fabricated data.

## Run locally

Start the API, database studio and frontend in separate terminals:

```powershell
pnpm --filter @onyx/api dev
pnpm --filter @onyx/db db:studio
pnpm --filter @onyx/web dev
```

## Security reminder

The ZIP intentionally excludes `.env`, `node_modules` and local secrets. Copy `.env.example` to `.env` and add your own local values. Any credentials that have been included in a shared archive should be rotated before production use.
