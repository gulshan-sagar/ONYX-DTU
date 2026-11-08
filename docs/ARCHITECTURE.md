# Architecture decisions

## 1. Modular monolith

The first release is a single deployable API with clear domain boundaries. Modules may be extracted only when operational evidence justifies it.

## 2. Identity and branding

`organisations.id` is the permanent identity. `display_name`, logo, tagline and colours are mutable branding fields. Do not use display names as keys or embed them into relational references.

## 3. Tenant isolation

Every organisation-owned row carries `organisation_id`. Every API query and mutation must scope access by the authenticated user's organisation membership. Never trust an organisation ID supplied by the browser without checking membership and permission.

## 4. Tournament domain boundaries

- Fixture generation: determines opponents and bracket progression.
- Scheduling: determines time and prevents player/team conflicts.
- Station allocation: assigns physical or virtual resources.
- Match operations: tracks readiness, start, result submission, verification and disputes.

These services communicate through explicit contracts. A fixture is not a schedule, and a schedule is not a station assignment.

## 5. Data integrity

Published fixtures and verified results require explicit versioned amendments. Keep audit records for administrative actions. Avoid destructive updates to historical competition data.

## 6. Offline operations

Only cache the minimum operational data needed for a venue outage. Do not cache private lobby credentials or sensitive participant information by default. Offline writes require idempotency keys, conflict detection and visible sync state.
