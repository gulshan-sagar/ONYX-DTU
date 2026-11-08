import { createMiddleware } from "hono/factory";
import { and, eq } from "drizzle-orm";
import {
  db,
  organisationMemberships,
  organisations,
  type MembershipRole,
} from "@onyx/db";
import { auth } from "./index";
import { isUuid } from "./role-policy";

type OrganisationAccessVariables = {
  organisationMembership: typeof organisationMemberships.$inferSelect;
  organisation: typeof organisations.$inferSelect;
  authenticatedUserId: string;
};

/**
 * Protect an organisation route using the signed-in user's membership.
 * The organisation ID comes from the route, while identity always comes
 * from the verified Better Auth session.
 */
export function requireOrganisationRole(allowedRoles: MembershipRole[]) {
  return createMiddleware<{ Variables: OrganisationAccessVariables }>(async (context, next) => {
    const session = await auth.api.getSession({ headers: context.req.raw.headers });

    if (!session) {
      return context.json({ error: "Authentication required." }, 401);
    }

    const organisationId = context.req.param("organisationId");
    if (!organisationId || !isUuid(organisationId)) {
      return context.json({ error: "A valid organisation UUID is required in the route." }, 400);
    }

    const [organisation] = await db
      .select()
      .from(organisations)
      .where(eq(organisations.id, organisationId))
      .limit(1);

    if (!organisation || organisation.status !== "active") {
      return context.json({ error: "Organisation not found." }, 404);
    }

    const [membership] = await db
      .select()
      .from(organisationMemberships)
      .where(
        and(
          eq(organisationMemberships.organisationId, organisationId),
          eq(organisationMemberships.userId, session.user.id),
        ),
      )
      .limit(1);

    if (!membership || !allowedRoles.includes(membership.role)) {
      return context.json({ error: "You do not have permission to access this organisation resource." }, 403);
    }

    context.set("organisationMembership", membership);
    context.set("organisation", organisation);
    context.set("authenticatedUserId", session.user.id);
    await next();
  });
}

export type { OrganisationAccessVariables };
