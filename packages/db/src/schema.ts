import {
  pgTable,
  pgEnum,
  uuid,
  varchar,
  text,
  timestamp,
  boolean,
  jsonb,
  integer,
  uniqueIndex,
  index,
  check,
} from "drizzle-orm/pg-core";
import { sql } from "drizzle-orm";

export const organisationStatus = pgEnum("organisation_status", ["active", "suspended"]);
export const membershipRole = pgEnum("membership_role", ["owner", "admin", "organiser", "referee", "volunteer", "participant"]);
export type MembershipRole = (typeof membershipRole.enumValues)[number];
export const eventStatus = pgEnum("event_status", ["draft", "published", "registration_open", "in_progress", "completed", "cancelled", "archived"]);

export const organisations = pgTable("organisations", {
  id: uuid("id").defaultRandom().primaryKey(),
  slug: varchar("slug", { length: 80 }).notNull().unique(),
  displayName: varchar("display_name", { length: 120 }).notNull(),
  shortName: varchar("short_name", { length: 40 }),
  logoUrl: text("logo_url"),
  tagline: varchar("tagline", { length: 180 }),
  primaryColor: varchar("primary_color", { length: 7 }).default("#B84F60").notNull(),
  secondaryColor: varchar("secondary_color", { length: 7 }).default("#171217").notNull(),
  contactEmail: varchar("contact_email", { length: 255 }),
  websiteUrl: text("website_url"),
  socialLinks: jsonb("social_links").$type<Record<string, string>>().default({}).notNull(),
  settings: jsonb("settings").$type<Record<string, unknown>>().default({}).notNull(),
  status: organisationStatus("status").default("active").notNull(),
  createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).defaultNow().notNull(),
}, (table) => [
  index("organisations_status_idx").on(table.status),
]);

export const organisationMemberships = pgTable("organisation_memberships", {
  id: uuid("id").defaultRandom().primaryKey(),
  organisationId: uuid("organisation_id").notNull().references(() => organisations.id, { onDelete: "cascade" }),
  userId: text("user_id").notNull(),
  role: membershipRole("role").default("participant").notNull(),
  permissions: jsonb("permissions").$type<string[]>().default([]).notNull(),
  createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
}, (table) => [
  uniqueIndex("org_membership_user_unique").on(table.organisationId, table.userId),
  index("org_membership_user_idx").on(table.userId),
]);

export const playerProfiles = pgTable("player_profiles", {
  id: uuid("id").defaultRandom().primaryKey(),
  userId: text("user_id").notNull().unique(),
  displayName: varchar("display_name", { length: 80 }).notNull(),
  gamerTag: varchar("gamer_tag", { length: 40 }),
  avatarUrl: text("avatar_url"),
  bio: varchar("bio", { length: 280 }),
  gamingAccounts: jsonb("gaming_accounts").$type<Record<string, string>>().default({}).notNull(),
  createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).defaultNow().notNull(),
}, (table) => [
  uniqueIndex("player_profiles_gamer_tag_lower_unique")
    .on(sql`lower(${table.gamerTag})`)
    .where(sql`${table.gamerTag} is not null and btrim(${table.gamerTag}) <> ''`),
]);

export const events = pgTable("events", {
  id: uuid("id").defaultRandom().primaryKey(),
  organisationId: uuid("organisation_id").notNull().references(() => organisations.id, { onDelete: "restrict" }),
  name: varchar("name", { length: 160 }).notNull(),
  slug: varchar("slug", { length: 180 }).notNull(),
  description: text("description"),
  status: eventStatus("status").default("draft").notNull(),
  mode: varchar("mode", { length: 20 }).default("offline").notNull(),
  venueName: varchar("venue_name", { length: 180 }),
  venueAddress: text("venue_address"),
  startsAt: timestamp("starts_at", { withTimezone: true }),
  endsAt: timestamp("ends_at", { withTimezone: true }),
  registrationOpensAt: timestamp("registration_opens_at", { withTimezone: true }),
  registrationClosesAt: timestamp("registration_closes_at", { withTimezone: true }),
  capacity: integer("capacity"),
  rules: text("rules"),
  publishedAt: timestamp("published_at", { withTimezone: true }),
  createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).defaultNow().notNull(),
}, (table) => [
  uniqueIndex("events_org_slug_unique").on(table.organisationId, table.slug),
  index("events_org_status_idx").on(table.organisationId, table.status),
  index("events_start_idx").on(table.startsAt),
]);

export const tournamentGame = pgEnum("tournament_game", [
  "tekken7",
  "fc26",
  "mortal_kombat1",
  "valorant",
  "cs2",
  "bgmi",
  "r6_siege",
  "f1_25",
]);
export const tournamentFormat = pgEnum("tournament_format", ["single_elimination", "round_robin", "double_elimination"]);
export const tournamentEntryType = pgEnum("tournament_entry_type", ["individual", "team"]);
export const tournamentStatus = pgEnum("tournament_status", ["draft", "registration_open", "registration_closed", "ready", "in_progress", "completed", "cancelled"]);
export const registrationStatus = pgEnum("registration_status", ["confirmed", "waitlisted", "cancelled"]);
export const teamMemberRole = pgEnum("team_member_role", ["captain", "member"]);
export const teamInvitationStatus = pgEnum("team_invitation_status", ["pending", "accepted", "declined", "cancelled"]);

export const teams = pgTable("teams", {
  id: uuid("id").defaultRandom().primaryKey(),
  organisationId: uuid("organisation_id").notNull().references(() => organisations.id, { onDelete: "cascade" }),
  eventId: uuid("event_id").references(() => events.id, { onDelete: "set null" }),
  name: varchar("name", { length: 80 }).notNull(),
  tag: varchar("tag", { length: 12 }),
  targetSize: integer("target_size"),
  captainUserId: text("captain_user_id").notNull(),
  createdByUserId: text("created_by_user_id").notNull(),
  createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).defaultNow().notNull(),
}, (table) => [
  uniqueIndex("teams_org_name_unique").on(table.organisationId, table.name),
  index("teams_org_idx").on(table.organisationId),
  index("teams_event_idx").on(table.eventId),
  index("teams_captain_idx").on(table.captainUserId),
]);

export const teamMembers = pgTable("team_members", {
  id: uuid("id").defaultRandom().primaryKey(),
  teamId: uuid("team_id").notNull().references(() => teams.id, { onDelete: "cascade" }),
  userId: text("user_id").notNull(),
  role: teamMemberRole("role").default("member").notNull(),
  joinedAt: timestamp("joined_at", { withTimezone: true }).defaultNow().notNull(),
}, (table) => [
  uniqueIndex("team_member_user_unique").on(table.teamId, table.userId),
  index("team_member_user_idx").on(table.userId),
]);

export const teamInvitations = pgTable("team_invitations", {
  id: uuid("id").defaultRandom().primaryKey(),
  organisationId: uuid("organisation_id").notNull().references(() => organisations.id, { onDelete: "cascade" }),
  teamId: uuid("team_id").notNull().references(() => teams.id, { onDelete: "cascade" }),
  eventId: uuid("event_id").references(() => events.id, { onDelete: "cascade" }),
  invitedUserId: text("invited_user_id").notNull(),
  invitedByUserId: text("invited_by_user_id").notNull(),
  status: teamInvitationStatus("status").default("pending").notNull(),
  message: varchar("message", { length: 280 }),
  createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
  respondedAt: timestamp("responded_at", { withTimezone: true }),
}, (table) => [
  uniqueIndex("team_invitations_pending_unique")
    .on(table.teamId, table.invitedUserId)
    .where(sql`${table.status} = 'pending'`),
  index("team_invitations_invited_user_idx").on(table.invitedUserId, table.status),
  index("team_invitations_team_idx").on(table.teamId),
  index("team_invitations_event_idx").on(table.eventId),
]);

export const tournaments = pgTable("tournaments", {
  id: uuid("id").defaultRandom().primaryKey(),
  organisationId: uuid("organisation_id").notNull().references(() => organisations.id, { onDelete: "cascade" }),
  eventId: uuid("event_id").notNull().references(() => events.id, { onDelete: "restrict" }),
  name: varchar("name", { length: 120 }).notNull(),
  slug: varchar("slug", { length: 140 }).notNull(),
  game: tournamentGame("game").notNull(),
  format: tournamentFormat("format").notNull(),
  entryType: tournamentEntryType("entry_type").notNull(),
  status: tournamentStatus("status").default("draft").notNull(),
  capacity: integer("capacity"),
  minTeamSize: integer("min_team_size").default(2),
  maxTeamSize: integer("max_team_size").default(5),
  registrationOpensAt: timestamp("registration_opens_at", { withTimezone: true }),
  registrationClosesAt: timestamp("registration_closes_at", { withTimezone: true }),
  settings: jsonb("settings").$type<Record<string, unknown>>().default({}).notNull(),
  createdByUserId: text("created_by_user_id").notNull(),
  publishedAt: timestamp("published_at", { withTimezone: true }),
  createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).defaultNow().notNull(),
}, (table) => [
  uniqueIndex("tournaments_org_slug_unique").on(table.organisationId, table.slug),
  index("tournaments_event_idx").on(table.eventId),
  index("tournaments_org_status_idx").on(table.organisationId, table.status),
  check("tournaments_capacity_positive", sql`${table.capacity} is null or ${table.capacity} > 0`),
  check("tournaments_team_size_valid", sql`${table.minTeamSize} is null or ${table.maxTeamSize} is null or (${table.minTeamSize} > 0 and ${table.maxTeamSize} >= ${table.minTeamSize})`),
]);

export const tournamentRegistrations = pgTable("tournament_registrations", {
  id: uuid("id").defaultRandom().primaryKey(),
  organisationId: uuid("organisation_id").notNull().references(() => organisations.id, { onDelete: "cascade" }),
  tournamentId: uuid("tournament_id").notNull().references(() => tournaments.id, { onDelete: "cascade" }),
  entryType: tournamentEntryType("entry_type").notNull(),
  participantUserId: text("participant_user_id"),
  teamId: uuid("team_id").references(() => teams.id, { onDelete: "restrict" }),
  status: registrationStatus("status").default("confirmed").notNull(),
  registeredByUserId: text("registered_by_user_id").notNull(),
  createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).defaultNow().notNull(),
}, (table) => [
  uniqueIndex("tournament_registration_user_unique").on(table.tournamentId, table.participantUserId).where(sql`${table.status} <> 'cancelled'`),
  uniqueIndex("tournament_registration_team_unique").on(table.tournamentId, table.teamId).where(sql`${table.status} <> 'cancelled'`),
  index("tournament_registration_org_idx").on(table.organisationId),
  index("tournament_registration_tournament_status_idx").on(table.tournamentId, table.status),
  check("tournament_registration_entry_target_check", sql`(${table.entryType} = 'individual' and ${table.participantUserId} is not null and ${table.teamId} is null) or (${table.entryType} = 'team' and ${table.teamId} is not null and ${table.participantUserId} is null)`),
]);

// ── Day 2: Match lifecycle and fixture enums ──────────────────────────

export const matchStatus = pgEnum("match_status", [
  "scheduled",
  "ready",
  "in_progress",
  "completed",
  "cancelled",
  "bye",
]);

export const matchResultStatus = pgEnum("match_result_status", [
  "pending",
  "submitted",
  "verified",
  "disputed",
  "corrected",
]);

// ── Day 2: Tournament Rounds ──────────────────────────────────────────

export const tournamentRounds = pgTable("tournament_rounds", {
  id: uuid("id").defaultRandom().primaryKey(),
  tournamentId: uuid("tournament_id").notNull().references(() => tournaments.id, { onDelete: "cascade" }),
  roundNumber: integer("round_number").notNull(),
  name: varchar("name", { length: 120 }),
  bracketVersion: integer("bracket_version").default(1).notNull(),
  createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
}, (table) => [
  uniqueIndex("tournament_round_unique").on(table.tournamentId, table.roundNumber, table.bracketVersion),
  index("tournament_rounds_tournament_idx").on(table.tournamentId),
]);

// ── Day 2: Matches ───────────────────────────────────────────────────

export const matches = pgTable("matches", {
  id: uuid("id").defaultRandom().primaryKey(),
  tournamentId: uuid("tournament_id").notNull().references(() => tournaments.id, { onDelete: "cascade" }),
  organisationId: uuid("organisation_id").notNull().references(() => organisations.id, { onDelete: "cascade" }),
  roundId: uuid("round_id").notNull().references(() => tournamentRounds.id, { onDelete: "cascade" }),
  matchNumber: integer("match_number").notNull(),
  status: matchStatus("status").default("scheduled").notNull(),
  scheduledAt: timestamp("scheduled_at", { withTimezone: true }),
  startedAt: timestamp("started_at", { withTimezone: true }),
  completedAt: timestamp("completed_at", { withTimezone: true }),
  stationName: varchar("station_name", { length: 80 }),
  bracketType: varchar("bracket_type", { length: 16 }).default("winners").notNull(),
  nextMatchId: uuid("next_match_id"),
  nextMatchSlot: integer("next_match_slot"),
  loserNextMatchId: uuid("loser_next_match_id"),
  loserNextMatchSlot: integer("loser_next_match_slot"),
  notes: text("notes"),
  createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).defaultNow().notNull(),
}, (table) => [
  uniqueIndex("match_tournament_number_unique").on(table.tournamentId, table.matchNumber),
  index("matches_tournament_idx").on(table.tournamentId),
  index("matches_round_idx").on(table.roundId),
  index("matches_status_idx").on(table.tournamentId, table.status),
]);

// ── Day 2: Match Participants ─────────────────────────────────────────

export const matchParticipants = pgTable("match_participants", {
  id: uuid("id").defaultRandom().primaryKey(),
  matchId: uuid("match_id").notNull().references(() => matches.id, { onDelete: "cascade" }),
  registrationId: uuid("registration_id").references(() => tournamentRegistrations.id, { onDelete: "restrict" }),
  seed: integer("seed"),
  slot: integer("slot").notNull(), // 1 or 2
  isWinner: boolean("is_winner"),
  createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
}, (table) => [
  uniqueIndex("match_participant_slot_unique").on(table.matchId, table.slot),
  index("match_participants_match_idx").on(table.matchId),
  index("match_participants_registration_idx").on(table.registrationId),
]);

// ── Day 2: Match Results ──────────────────────────────────────────────

export const matchResults = pgTable("match_results", {
  id: uuid("id").defaultRandom().primaryKey(),
  matchId: uuid("match_id").notNull().references(() => matches.id, { onDelete: "cascade" }).unique(),
  winnerRegistrationId: uuid("winner_registration_id").references(() => tournamentRegistrations.id, { onDelete: "restrict" }),
  status: matchResultStatus("status").default("pending").notNull(),
  scoreData: jsonb("score_data").$type<Record<string, unknown>>().default({}).notNull(),
  submittedByUserId: text("submitted_by_user_id"),
  verifiedByUserId: text("verified_by_user_id"),
  submittedAt: timestamp("submitted_at", { withTimezone: true }),
  verifiedAt: timestamp("verified_at", { withTimezone: true }),
  notes: text("notes"),
  createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).defaultNow().notNull(),
}, (table) => [
  index("match_results_match_idx").on(table.matchId),
  index("match_results_status_idx").on(table.status),
]);

// ── Day 2: Result Audit Log ───────────────────────────────────────────

export const resultAuditLog = pgTable("result_audit_log", {
  id: uuid("id").defaultRandom().primaryKey(),
  matchId: uuid("match_id").notNull().references(() => matches.id, { onDelete: "cascade" }),
  action: varchar("action", { length: 40 }).notNull(), // 'submitted', 'verified', 'corrected', 'reopened'
  previousScoreData: jsonb("previous_score_data").$type<Record<string, unknown>>(),
  newScoreData: jsonb("new_score_data").$type<Record<string, unknown>>(),
  previousWinnerRegistrationId: uuid("previous_winner_registration_id"),
  newWinnerRegistrationId: uuid("new_winner_registration_id"),
  performedByUserId: text("performed_by_user_id").notNull(),
  reason: text("reason"),
  createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
}, (table) => [
  index("result_audit_match_idx").on(table.matchId),
  index("result_audit_time_idx").on(table.createdAt),
]);

// ── Day 6: Gaming Stations & Offline Operations ───────────────────────

export const gamingStations = pgTable("gaming_stations", {
  id: uuid("id").defaultRandom().primaryKey(),
  organisationId: uuid("organisation_id").notNull().references(() => organisations.id, { onDelete: "cascade" }),
  name: varchar("name", { length: 80 }).notNull(),
  stationType: varchar("station_type", { length: 40 }).default("console").notNull(),
  status: varchar("status", { length: 30 }).default("available").notNull(), // available, occupied, maintenance
  currentMatchId: uuid("current_match_id"),
  notes: text("notes"),
  createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).defaultNow().notNull(),
}, (table) => [
  uniqueIndex("gaming_stations_org_name_unique").on(table.organisationId, table.name),
  index("gaming_stations_org_idx").on(table.organisationId),
]);

export const checkIns = pgTable("check_ins", {
  id: uuid("id").defaultRandom().primaryKey(),
  organisationId: uuid("organisation_id").notNull().references(() => organisations.id, { onDelete: "cascade" }),
  eventId: uuid("event_id").notNull().references(() => events.id, { onDelete: "cascade" }),
  tournamentId: uuid("tournament_id").references(() => tournaments.id, { onDelete: "cascade" }),
  userId: text("user_id").notNull(),
  registrationId: uuid("registration_id").references(() => tournamentRegistrations.id, { onDelete: "cascade" }),
  method: varchar("method", { length: 20 }).default("manual").notNull(), // manual, qr
  checkedInByUserId: text("checked_in_by_user_id").notNull(),
  checkedInAt: timestamp("checked_in_at", { withTimezone: true }).defaultNow().notNull(),
  notes: text("notes"),
}, (table) => [
  uniqueIndex("check_in_event_user_unique").on(table.eventId, table.userId),
  index("check_ins_org_idx").on(table.organisationId),
  index("check_ins_event_idx").on(table.eventId),
]);

export const announcements = pgTable("announcements", {
  id: uuid("id").defaultRandom().primaryKey(),
  organisationId: uuid("organisation_id").notNull().references(() => organisations.id, { onDelete: "cascade" }),
  eventId: uuid("event_id").references(() => events.id, { onDelete: "cascade" }),
  tournamentId: uuid("tournament_id").references(() => tournaments.id, { onDelete: "cascade" }),
  title: varchar("title", { length: 140 }).notNull(),
  content: text("content").notNull(),
  type: varchar("type", { length: 30 }).default("broadcast").notNull(), // broadcast, match_call, emergency
  isPinned: boolean("is_pinned").default(false).notNull(),
  createdByUserId: text("created_by_user_id").notNull(),
  createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
}, (table) => [
  index("announcements_org_idx").on(table.organisationId),
  index("announcements_event_idx").on(table.eventId),
]);

// ── Notifications ────────────────────────────────────────────────────

export const notifications = pgTable("notifications", {
  id: uuid("id").defaultRandom().primaryKey(),
  organisationId: uuid("organisation_id").references(() => organisations.id, { onDelete: "cascade" }),
  userId: text("user_id").notNull(),
  targetRole: varchar("target_role", { length: 40 }),
  type: varchar("type", { length: 50 }).notNull(),
  title: varchar("title", { length: 180 }).notNull(),
  message: text("message").notNull(),
  read: boolean("read").default(false).notNull(),
  actionPage: varchar("action_page", { length: 80 }),
  actionLabel: varchar("action_label", { length: 80 }),
  actionPayload: jsonb("action_payload").$type<Record<string, unknown>>().default({}).notNull(),
  createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).defaultNow().notNull(),
}, (table) => [
  index("notifications_user_idx").on(table.userId),
  index("notifications_org_idx").on(table.organisationId),
  index("notifications_user_read_idx").on(table.userId, table.read),
  index("notifications_created_idx").on(table.createdAt),
]);

// ── Phase 2: AI Review Queue, Free Agents & Station Bookings ─────────

export const matchResultSubmissions = pgTable("match_result_submissions", {
  id: uuid("id").defaultRandom().primaryKey(),
  organisationId: uuid("organisation_id").notNull().references(() => organisations.id, { onDelete: "cascade" }),
  tournamentId: uuid("tournament_id").references(() => tournaments.id, { onDelete: "set null" }),
  matchId: uuid("match_id").references(() => matches.id, { onDelete: "set null" }),
  submittedByUserId: text("submitted_by_user_id").notNull(),
  game: tournamentGame("game").notNull(),
  reportedScore: jsonb("reported_score").$type<Record<string, unknown>>().default({}).notNull(),
  aiSummary: jsonb("ai_summary").$type<Record<string, unknown>>().default({}).notNull(),
  notes: text("notes"),
  status: varchar("status", { length: 16 }).default("pending").notNull(),
  reviewedByUserId: text("reviewed_by_user_id"),
  reviewNotes: text("review_notes"),
  createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
  reviewedAt: timestamp("reviewed_at", { withTimezone: true }),
}, (table) => [
  index("mrs_org_status_idx").on(table.organisationId, table.status),
]);

export const freeAgentListings = pgTable("free_agent_listings", {
  id: uuid("id").defaultRandom().primaryKey(),
  organisationId: uuid("organisation_id").notNull().references(() => organisations.id, { onDelete: "cascade" }),
  userId: text("user_id").notNull(),
  gamerTag: varchar("gamer_tag", { length: 40 }).notNull(),
  game: tournamentGame("game").notNull(),
  role: varchar("role", { length: 60 }),
  rankLabel: varchar("rank_label", { length: 60 }),
  bio: varchar("bio", { length: 280 }),
  availability: varchar("availability", { length: 120 }),
  status: varchar("status", { length: 16 }).default("active").notNull(),
  createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
}, (table) => [
  index("fal_org_game_idx").on(table.organisationId, table.game, table.status),
]);

export const stationBookings = pgTable("station_bookings", {
  id: uuid("id").defaultRandom().primaryKey(),
  organisationId: uuid("organisation_id").notNull().references(() => organisations.id, { onDelete: "cascade" }),
  stationId: uuid("station_id").notNull().references(() => gamingStations.id, { onDelete: "cascade" }),
  bookedByUserId: text("booked_by_user_id").notNull(),
  title: varchar("title", { length: 120 }).notNull(),
  startsAt: timestamp("starts_at", { withTimezone: true }).notNull(),
  endsAt: timestamp("ends_at", { withTimezone: true }).notNull(),
  status: varchar("status", { length: 16 }).default("confirmed").notNull(),
  createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
}, (table) => [
  index("sb_org_station_time_idx").on(table.organisationId, table.stationId, table.startsAt),
  check("station_bookings_interval_check", sql`${table.endsAt} > ${table.startsAt}`),
]);

// ── Type exports ──────────────────────────────────────────────────────

export type Organisation = typeof organisations.$inferSelect;
export type NewOrganisation = typeof organisations.$inferInsert;
export type Event = typeof events.$inferSelect;
export type NewEvent = typeof events.$inferInsert;
export type Team = typeof teams.$inferSelect;
export type TeamInvitation = typeof teamInvitations.$inferSelect;
export type Tournament = typeof tournaments.$inferSelect;
export type TournamentRegistration = typeof tournamentRegistrations.$inferSelect;
export type TournamentRound = typeof tournamentRounds.$inferSelect;
export type Match = typeof matches.$inferSelect;
export type MatchParticipant = typeof matchParticipants.$inferSelect;
export type MatchResult = typeof matchResults.$inferSelect;
export type ResultAuditEntry = typeof resultAuditLog.$inferSelect;
export type GamingStation = typeof gamingStations.$inferSelect;
export type CheckIn = typeof checkIns.$inferSelect;
export type Announcement = typeof announcements.$inferSelect;
export type Notification = typeof notifications.$inferSelect;
export type NewNotification = typeof notifications.$inferInsert;
export type MatchResultSubmission = typeof matchResultSubmissions.$inferSelect;
export type FreeAgentListing = typeof freeAgentListings.$inferSelect;
export type StationBooking = typeof stationBookings.$inferSelect;
