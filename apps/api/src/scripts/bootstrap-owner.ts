import { and, ilike, eq } from "drizzle-orm";
import {
  db,
  organisationMemberships,
  organisations,
  user,
} from "@onyx/db";

const ownerEmail = process.env.ONYX_OWNER_EMAIL?.trim() ?? "";
const organisationSlug = "onyx-dtu";

if (!ownerEmail) {
  throw new Error(
    "ONYX_OWNER_EMAIL is required. Set it to the verified email address of the account that should become the initial organisation owner.",
  );
}

async function bootstrapInitialOwner() {
  await db.transaction(async (tx) => {
    const matchingUsers = await tx
      .select({ id: user.id, email: user.email, emailVerified: user.emailVerified, name: user.name })
      .from(user)
      .where(ilike(user.email, ownerEmail))
      .limit(2);

    if (matchingUsers.length !== 1) {
      throw new Error(
        `Expected exactly one Better Auth user for ONYX_OWNER_EMAIL; found ${matchingUsers.length}. No changes were made.`,
      );
    }

    const owner = matchingUsers[0];
    if (!owner.emailVerified) {
      throw new Error(
        "The selected account has not verified its email. Verify the account before assigning organisation ownership. No changes were made.",
      );
    }

    let [organisation] = await tx
      .select()
      .from(organisations)
      .where(eq(organisations.slug, organisationSlug))
      .limit(1);

    if (!organisation) {
      const [createdOrganisation] = await tx
        .insert(organisations)
        .values({
          slug: organisationSlug,
          displayName: "ONYX-DTU",
          shortName: "DTU",
          tagline: "The Gaming and Esports Organisation of DTU",
        })
        .returning();
      organisation = createdOrganisation;
    }

    const memberships = await tx
      .select()
      .from(organisationMemberships)
      .where(eq(organisationMemberships.organisationId, organisation.id));

    const existingOwnerMembership = memberships.find(
      (membership) => membership.userId === owner.id,
    );

    if (existingOwnerMembership?.role === "owner") {
      console.log("Initial owner is already assigned. No changes were needed.");
      console.log(`Organisation: ${organisation.displayName} (${organisation.slug})`);
      console.log(`Owner account: ${owner.email}`);
      return;
    }

    if (memberships.length > 0 && !existingOwnerMembership) {
      throw new Error(
        "The organisation already has members. Refusing to assign the initial owner automatically. No membership changes were made.",
      );
    }

    if (existingOwnerMembership) {
      await tx
        .update(organisationMemberships)
        .set({ role: "owner" })
        .where(
          and(
            eq(organisationMemberships.id, existingOwnerMembership.id),
            eq(organisationMemberships.organisationId, organisation.id),
          ),
        );
    } else {
      await tx.insert(organisationMemberships).values({
        organisationId: organisation.id,
        userId: owner.id,
        role: "owner",
        permissions: [],
      });
    }

    console.log("Initial organisation owner assigned successfully.");
    console.log(`Organisation: ${organisation.displayName} (${organisation.slug})`);
    console.log(`Owner account: ${owner.email}`);
    console.log(`Role: owner`);
  });
}

bootstrapInitialOwner()
  .catch((error: unknown) => {
    console.error("Initial owner bootstrap failed:", error);
    process.exitCode = 1;
  })
  .finally(async () => {
    // postgres-js exposes the underlying client through the Drizzle database instance.
    await (db as unknown as { $client?: { end: () => Promise<void> } }).$client?.end();
  });
