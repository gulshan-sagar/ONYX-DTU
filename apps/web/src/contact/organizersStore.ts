export interface OrganizerContact {
  id: string;
  designation: string;
  name: string;
  phone: string;
  email: string;
  badge: string;
}

export const OFFICIAL_PLATFORM_EMAIL = "onyxplatforms.gg@gmail.com";
export const OWNER_PHONE = "+91 93196 97392";
export const OWNER_NAME = "Gulshan Sagar";

export const DEFAULT_ORGANIZERS: OrganizerContact[] = [
  {
    id: "org-president-lead",
    designation: "President & Lead Organizer",
    name: "Gulshan Sagar",
    phone: "+91 93196 97392",
    email: "onyxplatforms.gg@gmail.com",
    badge: "PRESIDENT & OWNER",
  },
  {
    id: "org-tournaments-ops",
    designation: "Tournament Operations Director",
    name: "Aryan Sharma",
    phone: "+91 98111 22334",
    email: "aryan.tournaments@dtu.ac.in",
    badge: "BRACKETS & SEEDING",
  },
  {
    id: "org-tech-lan",
    designation: "Technical & LAN Stations Lead",
    name: "Rohan Verma",
    phone: "+91 99222 33445",
    email: "rohan.tech@dtu.ac.in",
    badge: "HARDWARE & OBS",
  },
  {
    id: "org-grievance-arb",
    designation: "Player Grievances & Disputes Head",
    name: "Ananya Gupta",
    phone: "+91 97333 44556",
    email: "ananya.grievance@dtu.ac.in",
    badge: "ARBITRATION",
  },
  {
    id: "org-broadcast-live",
    designation: "Broadcast & Live Production",
    name: "Devansh Joshi",
    phone: "+91 98444 55667",
    email: "devansh.broadcast@dtu.ac.in",
    badge: "CASTER BOOTH",
  },
];

const STORAGE_KEY = "onyx_organizers_directory";

export function getStoredOrganizers(): OrganizerContact[] {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return DEFAULT_ORGANIZERS;
    const parsed = JSON.parse(raw);
    if (Array.isArray(parsed) && parsed.length > 0) {
      // Ensure President entry is always synchronized with Gulshan Sagar & onyxplatforms.gg@gmail.com
      return parsed.map((item: OrganizerContact) => {
        if (
          item.name === "Gulshan Kumar" ||
          item.email === "gulshan.president@dtu.ac.in" ||
          item.designation.toLowerCase().includes("president")
        ) {
          return {
            ...item,
            name: "Gulshan Sagar",
            phone: item.phone && item.phone !== "+91 98765 43210" ? item.phone : "+91 93196 97392",
            email: "onyxplatforms.gg@gmail.com",
            badge: item.badge || "PRESIDENT & OWNER",
          };
        }
        return item;
      });
    }
    return DEFAULT_ORGANIZERS;
  } catch (err) {
    console.error("Failed to parse stored organizers", err);
    return DEFAULT_ORGANIZERS;
  }
}

export function saveStoredOrganizers(organizers: OrganizerContact[]): void {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(organizers));
    window.dispatchEvent(new CustomEvent("onyx_organizers_updated", { detail: organizers }));
  } catch (err) {
    console.error("Failed to save organizers", err);
  }
}

export function resetStoredOrganizers(): OrganizerContact[] {
  try {
    localStorage.removeItem(STORAGE_KEY);
    window.dispatchEvent(new CustomEvent("onyx_organizers_updated", { detail: DEFAULT_ORGANIZERS }));
  } catch (err) {
    console.error("Failed to reset organizers", err);
  }
  return DEFAULT_ORGANIZERS;
}

export function isUserOwner(userRole?: string, userName?: string, userEmail?: string): boolean {
  const role = (userRole || "").toLowerCase().trim();
  if (role === "owner") return true;

  const email = (userEmail || "").toLowerCase().trim();
  if (
    email === "onyxplatforms.gg@gmail.com" ||
    email === "gulshansagar251201@gmail.com"
  ) {
    return true;
  }

  const name = (userName || "").toLowerCase().trim();
  if (name.includes("gulshan") && name.includes("sagar")) {
    return true;
  }

  return false;
}
