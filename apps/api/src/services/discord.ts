import { db, organisations } from "@onyx/db";
import { eq } from "drizzle-orm";

export interface DiscordEmbedField {
  name: string;
  value: string;
  inline?: boolean;
}

export interface DiscordNotification {
  title: string;
  description: string;
  color?: number;
  fields?: DiscordEmbedField[];
  url?: string;
}

const ONYX_RED = 14753096; // #E11D48 in decimal
const ALLOWED_DISCORD_WEBHOOK_HOSTS = new Set(["discord.com", "discordapp.com"]);

export function isValidDiscordWebhookUrl(raw: string): boolean {
  if (typeof raw !== "string") return false;
  const trimmed = raw.trim();
  if (!trimmed || trimmed.length > 512) return false;

  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol !== "https:") return false;
    if (!ALLOWED_DISCORD_WEBHOOK_HOSTS.has(parsed.hostname.toLowerCase())) return false;
    if (parsed.port !== "" && parsed.port !== "443") return false;
    if (!/^\/api\/(?:v\d+\/)?webhooks\/.+/.test(parsed.pathname)) return false;
    return true;
  } catch {
    return false;
  }
}

export async function getDiscordWebhookUrl(organisationId: string): Promise<string | null> {
  try {
    const [org] = await db
      .select({ settings: organisations.settings, socialLinks: organisations.socialLinks })
      .from(organisations)
      .where(eq(organisations.id, organisationId))
      .limit(1);

    if (!org) return null;

    const settings = org.settings as Record<string, unknown> | null;
    if (typeof settings?.discordWebhookUrl === "string" && settings.discordWebhookUrl.trim()) {
      return settings.discordWebhookUrl.trim();
    }

    const socials = org.socialLinks as Record<string, string> | null;
    if (typeof socials?.discordWebhook === "string" && socials.discordWebhook.trim()) {
      return socials.discordWebhook.trim();
    }

    return null;
  } catch {
    return null;
  }
}

export async function sendDiscordNotification(
  organisationId: string,
  notification: DiscordNotification,
): Promise<{ success: boolean; error?: string }> {
  try {
    const webhookUrl = await getDiscordWebhookUrl(organisationId);
    if (!webhookUrl) {
      return { success: false, error: "No Discord webhook configured for this organisation." };
    }
    if (!isValidDiscordWebhookUrl(webhookUrl)) {
      return { success: false, error: "Invalid Discord webhook URL." };
    }

    const payload = {
      username: "ONYX DTU Esports",
      avatar_url: "https://raw.githubusercontent.com/ONYX-DTU/branding/main/onyx-mark.png",
      embeds: [
        {
          title: notification.title,
          description: notification.description,
          url: notification.url,
          color: notification.color ?? ONYX_RED,
          fields: notification.fields ?? [],
          footer: {
            text: "ONYX DTU Platform • Live Operations Bot",
          },
          timestamp: new Date().toISOString(),
        },
      ],
    };

    const res = await fetch(webhookUrl, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
      redirect: "error",
      signal: AbortSignal.timeout(8000),
    });

    if (!res.ok) {
      return { success: false, error: `Discord responded with HTTP ${res.status}.` };
    }

    return { success: true };
  } catch {
    return {
      success: false,
      error: "Failed to dispatch Discord webhook.",
    };
  }
}

export async function notifyAnnouncement(
  organisationId: string,
  announcement: { title: string; content: string; type: string },
) {
  return sendDiscordNotification(organisationId, {
    title: `📢 ${announcement.title}`,
    description: announcement.content,
    color: announcement.type === "emergency" ? 15548997 : ONYX_RED,
    fields: [
      { name: "Broadcast Type", value: announcement.type.toUpperCase(), inline: true },
      { name: "Platform", value: "ONYX DTU Campus League", inline: true },
    ],
  });
}

export async function notifyMatchCall(
  organisationId: string,
  data: {
    matchNumber: number;
    game: string;
    stage: string;
    stationName?: string | null;
    p1: string;
    p2: string;
  },
) {
  return sendDiscordNotification(organisationId, {
    title: `⚔️ Match Call: Match #${data.matchNumber} (${data.game.toUpperCase()})`,
    description: `**${data.p1}** vs **${data.p2}**\nPlease report to your gaming station immediately.`,
    color: 3447003, // Blue
    fields: [
      { name: "Station", value: data.stationName || "Main Arena", inline: true },
      { name: "Round", value: data.stage || "Bracket Match", inline: true },
      { name: "Status", value: "Ready to Play", inline: true },
    ],
  });
}

export async function notifyChampion(
  organisationId: string,
  data: {
    tournamentName: string;
    game: string;
    championName: string;
    runnerUpName?: string | null;
  },
) {
  return sendDiscordNotification(organisationId, {
    title: `🏆 TOURNAMENT CHAMPION CROWNED!`,
    description: `Congratulations to **${data.championName}** for winning **${data.tournamentName}**!`,
    color: 15844367, // Gold
    fields: [
      { name: "Game", value: data.game.toUpperCase(), inline: true },
      { name: "Champion 🥇", value: data.championName, inline: true },
      ...(data.runnerUpName ? [{ name: "Runner-Up 🥈", value: data.runnerUpName, inline: true }] : []),
    ],
  });
}
