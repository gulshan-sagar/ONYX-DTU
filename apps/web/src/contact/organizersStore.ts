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

export function isUserOwner(userRole?: string): boolean {
  const role = (userRole || "").toLowerCase().trim();
  return role === "owner";
}

export function isUserAdminOrOwner(userRole?: string): boolean {
  const role = (userRole || "").toLowerCase().trim();
  return role === "admin" || role === "owner";
}
