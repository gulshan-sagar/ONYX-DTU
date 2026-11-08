
# ONYX Platform
# Phase 2.4: RBAC Hardening and Organisation Operations

## 1. Objective

This milestone strengthens organisation-level access control (RBAC) across ONYX.

The objective is to ensure that every organisation member can access only the resources and operations permitted by their assigned membership role.

Permissions must be enforced by the backend. Hiding frontend buttons is not a security control.

## 2. Supported Organisation Roles

ONYX supports six membership roles:

1. Owner
2. Admin
3. Organiser
4. Referee
5. Volunteer
6. Participant

Each membership belongs to a specific organisation.

A user's role in one organisation must not automatically grant permissions in another organisation.

## 3. Role Permission Matrix

| Capability | Owner | Admin | Organiser | Referee | Volunteer | Participant |
|---|---|---|---|---|---|---|
| View organisation | Yes | Yes | Yes | Yes | Yes | Yes |
| View member directory | Yes | Yes | Yes | Yes | Yes | Yes |
| Manage organisation settings | Yes | Yes | No | No | No | No |
| Create events | Yes | Yes | Yes | No | No | No |
| Edit draft events | Yes | Yes | Yes | No | No | No |
| Publish draft events | Yes | Yes | Yes | No | No | No |
| Delete draft events | Yes | Yes | No | No | No | No |
| Assign non-owner roles | Yes | Limited | No | No | No | No |
| Assign admin role | Yes | No | No | No | No | No |
| Remove non-owner members | Yes | Limited | No | No | No | No |
| Remove admin members | Yes | No | No | No | No | No |
| Transfer ownership | Separate workflow | No | No | No | No | No |

### Admin restrictions

Admins cannot:
- Assign another admin role.
- Change another admin's role.
- Remove another admin.
- Assign or remove the owner.
- Transfer organisation ownership.

### Owner restrictions

The owner cannot be removed or demoted through ordinary membership management.

Ownership transfer must use a dedicated, explicitly authorised workflow.

## 4. Organisation Isolation

Every organisation-owned database query must be scoped by the authenticated organisation membership.

The backend must:
- Authenticate the requesting user.
- Resolve their membership using the authenticated user ID.
- Verify membership in the requested organisation.
- Verify the required role.
- Scope resource queries to the requested organisation ID.

The backend must never trust an organisation ID supplied only by the browser.

## 5. Organisation Identity

ONYX uses two different identifiers:

- Organisation UUID: stable internal database identity.
- Organisation slug: human-readable identifier.

Example:

- UUID: `483ccec2-efca-442f-a534-4f0bed1587b9`
- Slug: `onyx-dtu`

These identifiers must never be treated as interchangeable.

Malformed UUID route parameters should be rejected before reaching PostgreSQL.

## 6. Event Lifecycle Protection

Events follow an explicit lifecycle:

1. Draft
2. Published
3. Cancelled or archived, where supported by the event workflow

Current verified behaviour:

- Draft events can be edited.
- Draft events can be published.
- Published events cannot be edited through the ordinary draft-edit endpoint.
- Published events cannot be deleted through the ordinary draft-delete endpoint.

Expected conflict response:

HTTP 409 Conflict

Published fixtures and verified results must not be silently changed.

## 7. Automated Tests

The role policy unit tests are located at:

`apps/api/src/auth/role-policy.test.ts`

They cover:

- Organisation visibility.
- Organisation management permissions.
- Event management permissions.
- Draft deletion permissions.
- Role assignment restrictions.
- Member removal restrictions.
- UUID validation.

Run the API tests:

```powershell
pnpm --filter @onyx/api test
```

Run TypeScript validation:

```powershell
pnpm --filter @onyx/api typecheck
```

Run the API build check:

```powershell
pnpm --filter @onyx/api build
```

These unit tests verify policy decisions. They do not replace authenticated API integration tests.

## 8. Remaining Work

The following work remains part of organisation operations:

- Authenticated integration tests for every role.
- Cross-organisation isolation tests.
- Member invitation and onboarding.
- Member removal and role-change audit logs.
- Ownership transfer workflow.
- Enforcement of any custom permission overrides.
- Organisation branding/settings API validation.
- Frontend member and role management interface.

## 9. Security Principles

1. Deny access by default.
2. Enforce permissions on the backend.
3. Never trust browser-provided user IDs.
4. Never trust browser-provided organisation ownership.
5. Scope every organisation-owned resource query.
6. Protect owner membership.
7. Prevent privilege escalation.
8. Record important administrative changes.
9. Preserve published tournament data.
10. Test security boundaries before production deployment.

## 10. Completion Criteria

Phase 2.4 is not complete until:

- All six roles have verified API permissions.
- Unauthorised operations return appropriate HTTP errors.
- Cross-organisation access is rejected.
- Owner protection is verified.
- Role changes are securely enforced.
- Automated tests pass.
- TypeScript validation passes.
- Production build checks pass.

**ONYX development principle: Reliability first. Modularity second. Scalability third.**
