import { useState, useEffect } from "react";
import {
  Phone,
  Mail,
  MessageSquare,
  Instagram,
  MapPin,
  X,
  ExternalLink,
  ShieldCheck,
  Send,
  CheckCircle2,
  Users,
  Plus,
  Trash2,
  Edit3,
  Save,
  RotateCcw,
  Crown,
} from "lucide-react";
import { soundFX } from "../audio/soundFX";
import {
  OrganizerContact,
  getStoredOrganizers,
  saveStoredOrganizers,
  resetStoredOrganizers,
  isUserAdminOrOwner,
  OFFICIAL_PLATFORM_EMAIL,
} from "./organizersStore";

interface ContactModalProps {
  isOpen: boolean;
  onClose: () => void;
  userRole?: string;
  userName?: string;
  userEmail?: string;
}

export function ContactModal({
  isOpen,
  onClose,
  userRole = "participant",
  userName,
  userEmail,
}: ContactModalProps) {
  const [organizers, setOrganizers] = useState<OrganizerContact[]>(() => getStoredOrganizers());
  const [isEditing, setIsEditing] = useState(false);
  const [saveToast, setSaveToast] = useState<string | null>(null);

  // Inquiry dispatch form state
  const [formSubmitted, setFormSubmitted] = useState(false);
  const [name, setName] = useState("");
  const [rollNo, setRollNo] = useState("");
  const [category, setCategory] = useState("Tournament Rules & Matches");
  const [message, setMessage] = useState("");

  const canManage = isUserAdminOrOwner(userRole);

  // Sync when storage updates externally
  useEffect(() => {
    const handleSync = (e: Event) => {
      const customEvent = e as CustomEvent<OrganizerContact[]>;
      if (customEvent.detail) {
        setOrganizers(customEvent.detail);
      } else {
        setOrganizers(getStoredOrganizers());
      }
    };
    window.addEventListener("onyx_organizers_updated", handleSync);
    return () => window.removeEventListener("onyx_organizers_updated", handleSync);
  }, []);

  if (!isOpen) return null;

  const handleUpdateField = (
    index: number,
    field: keyof OrganizerContact,
    value: string
  ) => {
    if (!canManage) return;
    const updated = [...organizers];
    updated[index] = { ...updated[index], [field]: value };
    setOrganizers(updated);
  };

  const handleAddDesignation = () => {
    if (!canManage) return;
    soundFX.playClick();
    const newRole: OrganizerContact = {
      id: `org-custom-${Date.now()}`,
      designation: "New Operational Designation",
      name: "Coordinator Name",
      phone: "+91 98000 00000",
      email: OFFICIAL_PLATFORM_EMAIL,
      badge: "COORDINATOR",
    };
    const updated = [...organizers, newRole];
    setOrganizers(updated);
    setIsEditing(true);
  };

  const handleRemoveDesignation = (index: number) => {
    if (!canManage) return;
    soundFX.playClick();
    const target = organizers[index];
    if (
      target.designation.toLowerCase().includes("president") &&
      !window.confirm(
        "Are you sure you want to delete the President & Lead Organizer designation?"
      )
    ) {
      return;
    }
    const filtered = organizers.filter((_, i) => i !== index);
    setOrganizers(filtered);
    saveStoredOrganizers(filtered);
    setSaveToast(`Removed ${target.name || "designation"} from directory.`);
    setTimeout(() => setSaveToast(null), 3000);
  };

  const handleSaveDirectory = () => {
    if (!canManage) return;
    soundFX.playVictory();
    saveStoredOrganizers(organizers);
    setSaveToast("Directorate details & designations saved successfully!");
    setIsEditing(false);
    setTimeout(() => {
      setSaveToast(null);
    }, 3500);
  };

  const handleResetDefaults = () => {
    if (!canManage) return;
    if (
      window.confirm(
        "Reset the directorate directory back to default ONYX leadership with Gulshan Sagar as President?"
      )
    ) {
      soundFX.playClick();
      const defs = resetStoredOrganizers();
      setOrganizers(defs);
      setSaveToast("Directorate directory restored to defaults.");
      setIsEditing(false);
      setTimeout(() => setSaveToast(null), 3500);
    }
  };

  const handleSubmitInquiry = (e: React.FormEvent) => {
    e.preventDefault();
    soundFX.playClick();
    setFormSubmitted(true);
    setTimeout(() => {
      setFormSubmitted(false);
      setName("");
      setRollNo("");
      setMessage("");
    }, 3500);
  };

  return (
    <div
      className="onyx-modal-backdrop fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4"
      onClick={(e) => e.target === e.currentTarget && onClose()}
      style={{
        backgroundColor: "rgba(4, 7, 12, 0.50)",
        backdropFilter: "blur(12px) saturate(140%)",
        WebkitBackdropFilter: "blur(12px) saturate(140%)",
      }}
    >
      <div
        className="onyx-modal-panel onyx-tactile-scroll w-full max-w-2xl max-h-[90vh] overflow-y-auto p-5 sm:p-7 space-y-6 rounded-3xl"
        style={{
          background: "linear-gradient(165deg, rgba(255, 255, 255, 0.10) 0%, rgba(16, 25, 38, 0.36) 45%, rgba(10, 16, 26, 0.28) 100%)",
          borderColor: "rgba(255, 255, 255, 0.22)",
          borderWidth: "1px",
          borderStyle: "solid",
          backdropFilter: "blur(24px) saturate(190%)",
          WebkitBackdropFilter: "blur(24px) saturate(190%)",
          boxShadow:
            "0 24px 64px -10px rgba(0, 0, 0, 0.70), 0 0 32px var(--theme-glow, rgba(255, 38, 63, 0.20)), inset 0 1.5px 1.5px rgba(255, 255, 255, 0.28), inset 0 -1.5px 2px rgba(0, 0, 0, 0.45)",
        }}
      >
        {/* Modal Header */}
        <div
          className="flex items-start justify-between pb-4 border-b"
          style={{ borderColor: "rgba(255, 255, 255, 0.12)" }}
        >
          <div>
            <div className="flex items-center gap-2 mb-2 flex-wrap">
              <span
                className="px-2.5 py-1 rounded-full text-[10px] font-bold font-mono uppercase tracking-wider flex items-center gap-1.5 w-fit border shadow-sm"
                style={{
                  background: "linear-gradient(135deg, rgba(255, 38, 63, 0.22) 0%, rgba(255, 38, 63, 0.08) 100%)",
                  borderColor: "rgba(255, 38, 63, 0.45)",
                  color: "#ff4d64",
                  boxShadow: "0 0 12px rgba(255, 38, 63, 0.25), inset 0 1px 1px rgba(255, 255, 255, 0.3)",
                }}
              >
                <Users className="w-3 h-3" />
                DTU ESPORTS COMMUNITY & SUPPORT
              </span>
              {canManage && (
                <span
                  className="px-2.5 py-1 rounded-full text-[10px] font-bold font-mono uppercase tracking-wider flex items-center gap-1.5 w-fit border shadow-sm"
                  style={{
                    background: "linear-gradient(135deg, rgba(198, 182, 144, 0.24) 0%, rgba(198, 182, 144, 0.10) 100%)",
                    borderColor: "rgba(198, 182, 144, 0.50)",
                    color: "var(--onyx-champagne, #e8d7b0)",
                    boxShadow: "0 0 12px rgba(198, 182, 144, 0.25), inset 0 1px 1px rgba(255, 255, 255, 0.3)",
                  }}
                >
                  <Crown className="w-3 h-3" />
                  ADMIN & OWNER EDIT ACCESS
                </span>
              )}
            </div>
            <h2 className="text-xl sm:text-2xl font-black tracking-tight text-white drop-shadow-md">
              Contact Us & Executive Directorate
            </h2>
            <p className="text-xs text-neutral-300 font-medium mt-1">
              Official campus channels, verified organizer directory, and directorate support.
            </p>
          </div>
          <button
            onClick={() => {
              soundFX.playClick();
              onClose();
            }}
            className="p-2 rounded-xl border transition-all duration-200 hover:scale-105"
            style={{
              background: "rgba(255, 255, 255, 0.06)",
              borderColor: "rgba(255, 255, 255, 0.14)",
              backdropFilter: "blur(16px)",
              color: "#ffffff",
              boxShadow: "0 2px 8px rgba(0, 0, 0, 0.3), inset 0 1px 1px rgba(255, 255, 255, 0.2)",
            }}
            aria-label="Close Contact Modal"
          >
            <X size={18} />
          </button>
        </div>

        {/* Success Toast */}
        {saveToast && (
          <div
            className="p-3.5 rounded-2xl border text-xs font-semibold flex items-center gap-2.5 shadow-lg animate-in fade-in"
            style={{
              background: "linear-gradient(135deg, rgba(16, 185, 129, 0.22) 0%, rgba(16, 185, 129, 0.10) 100%)",
              borderColor: "rgba(16, 185, 129, 0.50)",
              backdropFilter: "blur(20px)",
              color: "#34d399",
              boxShadow: "0 8px 24px -4px rgba(16, 185, 129, 0.3), inset 0 1px 1px rgba(255, 255, 255, 0.3)",
            }}
          >
            <CheckCircle2 className="w-4 h-4 shrink-0 text-emerald-400" />
            <span className="text-white font-medium">{saveToast}</span>
          </div>
        )}

        {/* Admin & Owner Directorate Control Bar */}
        {canManage && (
          <div
            className="p-4 rounded-2xl border flex flex-wrap items-center justify-between gap-3 shadow-md"
            style={{
              background: "linear-gradient(180deg, rgba(0, 0, 0, 0.16) 0%, rgba(198, 182, 144, 0.12) 100%)",
              borderColor: "rgba(198, 182, 144, 0.42)",
              backdropFilter: "blur(24px) saturate(190%)",
              WebkitBackdropFilter: "blur(24px) saturate(190%)",
              boxShadow:
                "0 8px 24px -4px rgba(0, 0, 0, 0.45), 0 0 20px rgba(198, 182, 144, 0.18), inset 0 1.5px 1.5px rgba(255, 255, 255, 0.25)",
            }}
          >
            <div className="flex items-center gap-3">
              <div
                className="w-9 h-9 rounded-xl flex items-center justify-center shrink-0 border shadow-inner"
                style={{
                  background: "linear-gradient(135deg, rgba(198, 182, 144, 0.30) 0%, rgba(198, 182, 144, 0.12) 100%)",
                  borderColor: "rgba(198, 182, 144, 0.55)",
                  color: "var(--onyx-champagne, #e8d7b0)",
                }}
              >
                <Crown className="w-4 h-4" />
              </div>
              <div>
                <strong className="text-xs block font-bold flex items-center gap-2 text-white">
                  Executive Directorate Management
                  <span
                    className="text-[10px] font-mono font-bold px-2 py-0.5 rounded-full border"
                    style={{
                      background: "rgba(198, 182, 144, 0.20)",
                      borderColor: "rgba(198, 182, 144, 0.45)",
                      color: "var(--onyx-champagne, #e8d7b0)",
                    }}
                  >
                    Admin & Owner
                  </span>
                </strong>
                <p className="text-[11px] text-neutral-300 font-medium">
                  {isEditing
                    ? "Editing designations, contacts, and roles. Click Save Directorate when finished."
                    : "Add, modify, or delete organizer roles directly with real-time platform synchronization."}
                </p>
              </div>
            </div>

            <div className="flex items-center gap-2 flex-wrap">
              {isEditing ? (
                <>
                  <button
                    type="button"
                    onClick={handleAddDesignation}
                    className="px-3 py-1.5 rounded-xl border text-xs font-semibold flex items-center gap-1.5 transition-all duration-200 hover:scale-105"
                    style={{
                      background: "linear-gradient(135deg, rgba(16, 185, 129, 0.22) 0%, rgba(16, 185, 129, 0.08) 100%)",
                      borderColor: "rgba(16, 185, 129, 0.45)",
                      color: "#34d399",
                      boxShadow: "0 4px 12px rgba(16, 185, 129, 0.2), inset 0 1px 1px rgba(255, 255, 255, 0.25)",
                    }}
                    title="Add a new organizer role"
                  >
                    <Plus size={13} className="text-emerald-400" /> Add Designation
                  </button>
                  <button
                    type="button"
                    onClick={handleSaveDirectory}
                    className="px-3.5 py-1.5 rounded-xl border text-xs font-bold flex items-center gap-1.5 transition-all duration-200 hover:scale-105 text-white"
                    style={{
                      background: "linear-gradient(135deg, #ff263f 0%, #d8142c 100%)",
                      borderColor: "rgba(255, 255, 255, 0.35)",
                      boxShadow: "0 4px 16px rgba(255, 38, 63, 0.45), inset 0 1.5px 1.5px rgba(255, 255, 255, 0.35)",
                    }}
                    title="Commit changes to local and cloud storage"
                  >
                    <Save size={13} /> Save Directorate
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setOrganizers(getStoredOrganizers());
                      setIsEditing(false);
                    }}
                    className="px-3 py-1.5 rounded-xl border text-xs font-medium text-neutral-300 transition-all duration-200 hover:scale-105 hover:bg-white/10"
                    style={{
                      background: "rgba(255, 255, 255, 0.06)",
                      borderColor: "rgba(255, 255, 255, 0.14)",
                    }}
                  >
                    Cancel
                  </button>
                </>
              ) : (
                <>
                  <button
                    type="button"
                    onClick={handleAddDesignation}
                    className="px-3 py-1.5 rounded-xl border text-xs font-semibold flex items-center gap-1.5 transition-all duration-200 hover:scale-105"
                    style={{
                      background: "linear-gradient(135deg, rgba(16, 185, 129, 0.22) 0%, rgba(16, 185, 129, 0.08) 100%)",
                      borderColor: "rgba(16, 185, 129, 0.45)",
                      color: "#34d399",
                      boxShadow: "0 4px 12px rgba(16, 185, 129, 0.2), inset 0 1px 1px rgba(255, 255, 255, 0.25)",
                    }}
                    title="Add a new organizer role"
                  >
                    <Plus size={13} className="text-emerald-400" /> Add Designation
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      soundFX.playClick();
                      setIsEditing(true);
                    }}
                    className="px-3.5 py-1.5 rounded-xl border text-xs font-bold flex items-center gap-1.5 shadow transition-all duration-200 hover:scale-105"
                    style={{
                      background: "linear-gradient(135deg, rgba(198, 182, 144, 0.35) 0%, rgba(198, 182, 144, 0.18) 100%)",
                      borderColor: "rgba(198, 182, 144, 0.60)",
                      color: "var(--onyx-champagne, #e8d7b0)",
                      boxShadow: "0 4px 16px rgba(198, 182, 144, 0.25), inset 0 1.5px 1.5px rgba(255, 255, 255, 0.35)",
                    }}
                    title="Edit designations and contacts"
                  >
                    <Edit3 size={13} /> Edit Directorate
                  </button>
                </>
              )}
            </div>
          </div>
        )}

        {/* Official Platform Email Banner (Floating Liquid Glass) */}
        <div
          className="p-4 sm:p-5 rounded-2xl border flex flex-wrap items-center justify-between gap-3 shadow-md transition-all duration-300 hover:-translate-y-0.5"
          style={{
            background: "linear-gradient(180deg, rgba(0, 0, 0, 0.16) 0%, rgba(255, 38, 63, 0.12) 100%)",
            borderColor: "rgba(255, 38, 63, 0.38)",
            backdropFilter: "blur(24px) saturate(190%)",
            WebkitBackdropFilter: "blur(24px) saturate(190%)",
            boxShadow:
              "0 8px 24px -4px rgba(0, 0, 0, 0.45), 0 0 20px var(--theme-glow, rgba(255, 38, 63, 0.18)), inset 0 1.5px 1.5px rgba(255, 255, 255, 0.24)",
          }}
        >
          <div className="flex items-center gap-3.5">
            <div
              className="w-11 h-11 rounded-2xl flex items-center justify-center shrink-0 border shadow-inner"
              style={{
                background: "linear-gradient(135deg, rgba(255, 38, 63, 0.28) 0%, rgba(255, 38, 63, 0.10) 100%)",
                borderColor: "rgba(255, 38, 63, 0.50)",
                color: "#ff4d64",
                boxShadow: "0 0 16px rgba(255, 38, 63, 0.3), inset 0 1px 1px rgba(255, 255, 255, 0.3)",
              }}
            >
              <Mail className="w-5 h-5" />
            </div>
            <div>
              <span
                className="text-[10px] font-black uppercase tracking-wider block font-mono"
                style={{ color: "#ff4d64" }}
              >
                OFFICIAL WEBSITE & INQUIRY EMAIL
              </span>
              <a
                href={`mailto:${OFFICIAL_PLATFORM_EMAIL}`}
                onClick={() => soundFX.playClick()}
                className="text-sm font-bold font-mono text-white transition hover:underline tracking-wide"
                title="Click to write email to ONYX Directorate"
              >
                {OFFICIAL_PLATFORM_EMAIL}
              </a>
            </div>
          </div>
          <a
            href={`mailto:${OFFICIAL_PLATFORM_EMAIL}`}
            onClick={() => soundFX.playClick()}
            className="px-4 py-2 rounded-xl border text-xs font-bold flex items-center gap-2 transition-all duration-200 hover:scale-105 shrink-0 text-white"
            style={{
              background: "linear-gradient(135deg, rgba(255, 38, 63, 0.25) 0%, rgba(255, 38, 63, 0.12) 100%)",
              borderColor: "rgba(255, 38, 63, 0.45)",
              boxShadow: "0 4px 14px rgba(255, 38, 63, 0.25), inset 0 1px 1px rgba(255, 255, 255, 0.25)",
            }}
            title="Compose email to official platform inbox"
          >
            <Mail className="w-3.5 h-3.5 text-rose-400" />
            Email Helpdesk
          </a>
        </div>

        {/* Instant Community Action Cards (Floating Frosted Glass) */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
          {/* WhatsApp Community */}
          <a
            href="https://chat.whatsapp.com/invite/onyx-dtu-esports"
            target="_blank"
            rel="noopener noreferrer"
            onClick={() => soundFX.playClick()}
            className="p-4 rounded-2xl border transition-all duration-300 hover:-translate-y-1 hover:shadow-xl group flex items-center justify-between"
            style={{
              background: "linear-gradient(180deg, rgba(0, 0, 0, 0.16) 0%, rgba(16, 185, 129, 0.12) 100%)",
              borderColor: "rgba(16, 185, 129, 0.38)",
              backdropFilter: "blur(24px) saturate(190%)",
              WebkitBackdropFilter: "blur(24px) saturate(190%)",
              boxShadow:
                "0 8px 24px -4px rgba(0, 0, 0, 0.45), 0 0 18px rgba(16, 185, 129, 0.18), inset 0 1.5px 1.5px rgba(255, 255, 255, 0.22)",
            }}
          >
            <div className="flex items-center gap-3">
              <div
                className="w-10 h-10 rounded-xl flex items-center justify-center text-white shadow-md group-hover:scale-105 transition-transform"
                style={{
                  background: "linear-gradient(135deg, #10b981 0%, #059669 100%)",
                  boxShadow: "0 0 14px rgba(16, 185, 129, 0.4), inset 0 1px 1px rgba(255, 255, 255, 0.3)",
                }}
              >
                <MessageSquare className="w-5 h-5" />
              </div>
              <div>
                <strong className="text-xs block font-bold text-white tracking-wide">
                  Official WhatsApp Community
                </strong>
                <span className="text-[11px] block font-medium text-emerald-200/90 mt-0.5">
                  500+ DTU Competitors & Announcements
                </span>
              </div>
            </div>
            <ExternalLink className="w-4 h-4 text-emerald-300/80 group-hover:translate-x-0.5 transition-transform" />
          </a>

          {/* Instagram Channel */}
          <a
            href="https://instagram.com/onyx_dtu"
            target="_blank"
            rel="noopener noreferrer"
            onClick={() => soundFX.playClick()}
            className="p-4 rounded-2xl border transition-all duration-300 hover:-translate-y-1 hover:shadow-xl group flex items-center justify-between"
            style={{
              background: "linear-gradient(180deg, rgba(0, 0, 0, 0.16) 0%, rgba(236, 72, 153, 0.12) 100%)",
              borderColor: "rgba(236, 72, 153, 0.38)",
              backdropFilter: "blur(24px) saturate(190%)",
              WebkitBackdropFilter: "blur(24px) saturate(190%)",
              boxShadow:
                "0 8px 24px -4px rgba(0, 0, 0, 0.45), 0 0 18px rgba(236, 72, 153, 0.18), inset 0 1.5px 1.5px rgba(255, 255, 255, 0.22)",
            }}
          >
            <div className="flex items-center gap-3">
              <div
                className="w-10 h-10 rounded-xl flex items-center justify-center text-white shadow-md group-hover:scale-105 transition-transform"
                style={{
                  background: "linear-gradient(135deg, #f59e0b 0%, #ec4899 50%, #8b5cf6 100%)",
                  boxShadow: "0 0 14px rgba(236, 72, 153, 0.4), inset 0 1px 1px rgba(255, 255, 255, 0.3)",
                }}
              >
                <Instagram className="w-5 h-5" />
              </div>
              <div>
                <strong className="text-xs block font-bold text-white tracking-wide">
                  @onyx_dtu Instagram
                </strong>
                <span className="text-[11px] block font-medium text-pink-200/90 mt-0.5">
                  Live Highlights, Brackets & Stories
                </span>
              </div>
            </div>
            <ExternalLink className="w-4 h-4 text-pink-300/80 group-hover:translate-x-0.5 transition-transform" />
          </a>
        </div>

        {/* Directorate Designations Section Header */}
        <div className="space-y-3.5">
          <div className="flex items-center justify-between flex-wrap gap-2">
            <h3 className="text-xs font-bold uppercase tracking-wider flex items-center gap-2 text-white">
              <ShieldCheck className="w-4 h-4 text-rose-500" />
              DTU Directorate Contacts by Designation
            </h3>
            <div className="flex items-center gap-2.5">
              <span className="text-[10px] font-mono text-neutral-400">
                {organizers.length} Verified Roles
              </span>
              {canManage && !isEditing && (
                <button
                  type="button"
                  onClick={handleAddDesignation}
                  className="px-2.5 py-1 rounded-lg border text-[11px] font-semibold flex items-center gap-1 transition-all duration-200 hover:scale-105"
                  style={{
                    background: "rgba(16, 185, 129, 0.15)",
                    borderColor: "rgba(16, 185, 129, 0.4)",
                    color: "#34d399",
                  }}
                  title="Add new designation"
                >
                  <Plus size={12} /> Add Role
                </button>
              )}
            </div>
          </div>

          {/* EDIT MODE (ADMIN & OWNER) */}
          {canManage && isEditing ? (
            <div className="space-y-4">
              {organizers.map((org, idx) => (
                <div
                  key={org.id || idx}
                  className="p-4 sm:p-5 rounded-2xl border space-y-3.5 shadow-lg transition-all"
                  style={{
                    background: "linear-gradient(165deg, rgba(22, 32, 46, 0.65) 0%, rgba(12, 18, 28, 0.52) 100%)",
                    borderColor: "rgba(198, 182, 144, 0.40)",
                    backdropFilter: "blur(24px) saturate(190%)",
                    WebkitBackdropFilter: "blur(24px) saturate(190%)",
                    boxShadow:
                      "0 8px 24px -4px rgba(0, 0, 0, 0.5), 0 0 20px rgba(198, 182, 144, 0.15), inset 0 1.5px 1.5px rgba(255, 255, 255, 0.25)",
                  }}
                >
                  <div
                    className="flex items-center justify-between gap-2 border-b pb-2.5"
                    style={{ borderColor: "rgba(255, 255, 255, 0.12)" }}
                  >
                    <span
                      className="text-[11px] font-mono uppercase font-bold flex items-center gap-1.5"
                      style={{ color: "var(--onyx-champagne, #e8d7b0)" }}
                    >
                      <Crown className="w-3.5 h-3.5" />
                      Role #{idx + 1}: {org.name || "Unnamed"}
                    </span>
                    <button
                      type="button"
                      onClick={() => handleRemoveDesignation(idx)}
                      className="px-2.5 py-1 rounded-xl border transition-all duration-200 hover:scale-105 flex items-center gap-1.5 text-[11px] font-bold"
                      style={{
                        background: "rgba(239, 68, 68, 0.15)",
                        borderColor: "rgba(239, 68, 68, 0.4)",
                        color: "#f87171",
                      }}
                      title="Remove this designation"
                    >
                      <Trash2 size={13} /> Delete Role
                    </button>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <label className="text-[11px] font-semibold text-neutral-300 block mb-1">
                        Designation Title
                      </label>
                      <input
                        type="text"
                        value={org.designation}
                        onChange={(e) =>
                          handleUpdateField(idx, "designation", e.target.value)
                        }
                        placeholder="e.g. Technical Lead"
                        className="w-full px-3 py-2 text-xs rounded-xl text-white outline-none transition"
                        style={{
                          background: "rgba(8, 14, 22, 0.65)",
                          border: "1px solid rgba(255, 255, 255, 0.16)",
                          backdropFilter: "blur(16px)",
                          boxShadow: "inset 0 1.5px 2px rgba(0, 0, 0, 0.4)",
                        }}
                      />
                    </div>
                    <div>
                      <label className="text-[11px] font-semibold text-neutral-300 block mb-1">
                        Department / Badge Tag
                      </label>
                      <input
                        type="text"
                        value={org.badge}
                        onChange={(e) =>
                          handleUpdateField(idx, "badge", e.target.value)
                        }
                        placeholder="e.g. HARDWARE & OBS"
                        className="w-full px-3 py-2 text-xs font-mono rounded-xl text-white outline-none transition"
                        style={{
                          background: "rgba(8, 14, 22, 0.65)",
                          border: "1px solid rgba(255, 255, 255, 0.16)",
                          backdropFilter: "blur(16px)",
                          boxShadow: "inset 0 1.5px 2px rgba(0, 0, 0, 0.4)",
                        }}
                      />
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                    <div>
                      <label className="text-[11px] font-semibold text-neutral-300 block mb-1">
                        Organizer Name
                      </label>
                      <input
                        type="text"
                        value={org.name}
                        onChange={(e) =>
                          handleUpdateField(idx, "name", e.target.value)
                        }
                        placeholder="Full Name"
                        className="w-full px-3 py-2 text-xs rounded-xl text-white outline-none transition"
                        style={{
                          background: "rgba(8, 14, 22, 0.65)",
                          border: "1px solid rgba(255, 255, 255, 0.16)",
                          backdropFilter: "blur(16px)",
                          boxShadow: "inset 0 1.5px 2px rgba(0, 0, 0, 0.4)",
                        }}
                      />
                    </div>
                    <div>
                      <label className="text-[11px] font-semibold text-neutral-300 block mb-1">
                        Contact Phone
                      </label>
                      <input
                        type="text"
                        value={org.phone}
                        onChange={(e) =>
                          handleUpdateField(idx, "phone", e.target.value)
                        }
                        placeholder="+91 98765 43210"
                        className="w-full px-3 py-2 text-xs font-mono rounded-xl text-white outline-none transition"
                        style={{
                          background: "rgba(8, 14, 22, 0.65)",
                          border: "1px solid rgba(255, 255, 255, 0.16)",
                          backdropFilter: "blur(16px)",
                          boxShadow: "inset 0 1.5px 2px rgba(0, 0, 0, 0.4)",
                        }}
                      />
                    </div>
                    <div>
                      <label className="text-[11px] font-semibold text-neutral-300 block mb-1">
                        Official Email
                      </label>
                      <input
                        type="email"
                        value={org.email}
                        onChange={(e) =>
                          handleUpdateField(idx, "email", e.target.value)
                        }
                        placeholder={OFFICIAL_PLATFORM_EMAIL}
                        className="w-full px-3 py-2 text-xs font-mono rounded-xl text-white outline-none transition"
                        style={{
                          background: "rgba(8, 14, 22, 0.65)",
                          border: "1px solid rgba(255, 255, 255, 0.16)",
                          backdropFilter: "blur(16px)",
                          boxShadow: "inset 0 1.5px 2px rgba(0, 0, 0, 0.4)",
                        }}
                      />
                    </div>
                  </div>
                </div>
              ))}

              <button
                type="button"
                onClick={handleAddDesignation}
                className="w-full py-3.5 rounded-2xl border border-dashed text-xs font-bold flex items-center justify-center gap-2 transition-all duration-300 hover:scale-[1.01]"
                style={{
                  background: "linear-gradient(165deg, rgba(16, 185, 129, 0.12) 0%, rgba(14, 22, 32, 0.42) 100%)",
                  borderColor: "rgba(16, 185, 129, 0.45)",
                  backdropFilter: "blur(20px)",
                  color: "#34d399",
                  boxShadow: "0 4px 16px rgba(16, 185, 129, 0.12), inset 0 1px 1px rgba(255, 255, 255, 0.2)",
                }}
              >
                <Plus size={16} /> Add New Designation Role
              </button>

              <div
                className="flex items-center justify-between pt-3 border-t flex-wrap gap-2"
                style={{ borderColor: "rgba(255, 255, 255, 0.12)" }}
              >
                <button
                  type="button"
                  onClick={handleResetDefaults}
                  className="text-xs text-neutral-400 hover:text-white flex items-center gap-1.5 transition"
                >
                  <RotateCcw size={12} /> Reset to System Defaults
                </button>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      setOrganizers(getStoredOrganizers());
                      setIsEditing(false);
                    }}
                    className="px-3.5 py-1.5 text-xs font-medium rounded-xl text-neutral-300 border transition hover:bg-white/10"
                    style={{
                      background: "rgba(255, 255, 255, 0.06)",
                      borderColor: "rgba(255, 255, 255, 0.14)",
                    }}
                  >
                    Cancel
                  </button>
                  <button
                    type="button"
                    onClick={handleSaveDirectory}
                    className="px-4 py-1.5 rounded-xl text-xs font-bold flex items-center gap-1.5 shadow text-white transition hover:scale-105"
                    style={{
                      background: "linear-gradient(135deg, #ff263f 0%, #d8142c 100%)",
                      borderColor: "rgba(255, 255, 255, 0.35)",
                      boxShadow: "0 4px 16px rgba(255, 38, 63, 0.45), inset 0 1.5px 1.5px rgba(255, 255, 255, 0.35)",
                    }}
                  >
                    <Save size={14} /> Save Directorate
                  </button>
                </div>
              </div>
            </div>
          ) : (
            /* READ-ONLY VIEW (WITH INLINE ADMIN/OWNER ACTION CONTROLS) */
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
              {organizers.map((org, idx) => {
                const isPresident =
                  org.name.toLowerCase().includes("gulshan") ||
                  org.designation.toLowerCase().includes("president");

                return (
                  <div
                    key={org.id || org.designation + idx}
                    className="p-4 sm:p-4.5 rounded-2xl border transition-all duration-300 hover:-translate-y-1 hover:shadow-2xl flex flex-col justify-between group"
                    style={{
                      background: isPresident
                        ? "linear-gradient(165deg, rgba(198, 182, 144, 0.18) 0%, rgba(18, 26, 38, 0.55) 100%)"
                        : "linear-gradient(165deg, rgba(22, 32, 46, 0.58) 0%, rgba(12, 18, 28, 0.45) 100%)",
                      borderColor: isPresident
                        ? "rgba(198, 182, 144, 0.48)"
                        : "rgba(255, 255, 255, 0.14)",
                      backdropFilter: "blur(24px) saturate(190%)",
                      WebkitBackdropFilter: "blur(24px) saturate(190%)",
                      boxShadow: isPresident
                        ? "0 8px 24px -4px rgba(0, 0, 0, 0.45), 0 0 24px rgba(198, 182, 144, 0.22), inset 0 1.5px 1.5px rgba(255, 255, 255, 0.28)"
                        : "0 8px 24px -4px rgba(0, 0, 0, 0.45), 0 0 18px var(--theme-glow, rgba(255, 38, 63, 0.12)), inset 0 1.5px 1.5px rgba(255, 255, 255, 0.24)",
                    }}
                  >
                    <div>
                      <div className="flex items-center justify-between mb-2">
                        <span
                          className="text-[9.5px] font-black uppercase font-mono px-2.5 py-0.5 rounded-full border shadow-sm"
                          style={{
                            background: isPresident
                              ? "rgba(198, 182, 144, 0.20)"
                              : "rgba(255, 255, 255, 0.08)",
                            color: isPresident ? "var(--onyx-champagne, #f3e6ca)" : "#ffffff",
                            borderColor: isPresident
                              ? "rgba(198, 182, 144, 0.50)"
                              : "rgba(255, 255, 255, 0.18)",
                            boxShadow: "inset 0 1px 1px rgba(255, 255, 255, 0.25)",
                          }}
                        >
                          {org.badge}
                        </span>
                        <div className="flex items-center gap-1.5">
                          {isPresident && (
                            <span
                              className="text-[10px] font-mono flex items-center gap-1 font-black px-2 py-0.5 rounded-full border"
                              style={{
                                background: "rgba(198, 182, 144, 0.20)",
                                borderColor: "rgba(198, 182, 144, 0.50)",
                                color: "var(--onyx-champagne, #f3e6ca)",
                              }}
                            >
                              <Crown size={11} /> LEAD
                            </span>
                          )}
                          {canManage && (
                            <div className="flex items-center gap-1 opacity-80 group-hover:opacity-100 transition-opacity">
                              <button
                                type="button"
                                onClick={() => {
                                  soundFX.playClick();
                                  setIsEditing(true);
                                }}
                                className="p-1 rounded-lg border text-neutral-300 hover:text-white hover:bg-white/10 transition"
                                style={{
                                  background: "rgba(255, 255, 255, 0.06)",
                                  borderColor: "rgba(255, 255, 255, 0.14)",
                                }}
                                title="Edit this role"
                              >
                                <Edit3 size={11} />
                              </button>
                              <button
                                type="button"
                                onClick={() => handleRemoveDesignation(idx)}
                                className="p-1 rounded-lg border text-red-400 hover:text-red-300 hover:bg-red-500/20 transition"
                                style={{
                                  background: "rgba(239, 68, 68, 0.12)",
                                  borderColor: "rgba(239, 68, 68, 0.35)",
                                }}
                                title="Delete this role"
                              >
                                <Trash2 size={11} />
                              </button>
                            </div>
                          )}
                        </div>
                      </div>
                      <strong className="text-sm block font-bold text-white tracking-wide mt-1">
                        {org.name}
                      </strong>
                      <span className="text-xs block leading-tight font-medium text-neutral-300 mt-0.5">
                        {org.designation}
                      </span>
                    </div>

                    <div
                      className="mt-3.5 pt-2.5 border-t flex items-center justify-between text-xs"
                      style={{ borderColor: "rgba(255, 255, 255, 0.12)" }}
                    >
                      <a
                        href={`tel:${org.phone.replace(/\s+/g, "")}`}
                        onClick={() => soundFX.playClick()}
                        className="flex items-center gap-2 font-mono font-bold text-white transition hover:text-emerald-400"
                        title={`Call ${org.name}`}
                      >
                        <Phone className="w-3.5 h-3.5 text-emerald-400" />
                        {org.phone}
                      </a>

                      <a
                        href={`mailto:${org.email}`}
                        onClick={() => soundFX.playClick()}
                        className="p-1.5 rounded-xl border transition-all duration-200 hover:scale-105"
                        style={{
                          background: "rgba(255, 255, 255, 0.08)",
                          borderColor: "rgba(255, 255, 255, 0.16)",
                          color: "#ff4d64",
                          boxShadow: "inset 0 1px 1px rgba(255, 255, 255, 0.2)",
                        }}
                        title={`Email ${org.name}`}
                      >
                        <Mail className="w-3.5 h-3.5" />
                      </a>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        {/* Campus Venue Location (Floating Glass) */}
        <div
          className="p-4 sm:p-4.5 rounded-2xl border flex items-start gap-3.5 shadow-md"
          style={{
            background: "linear-gradient(180deg, rgba(0, 0, 0, 0.16) 0%, rgba(255, 255, 255, 0.04) 100%)",
            borderColor: "rgba(255, 255, 255, 0.14)",
            backdropFilter: "blur(24px) saturate(190%)",
            WebkitBackdropFilter: "blur(24px) saturate(190%)",
            boxShadow:
              "0 8px 24px -4px rgba(0, 0, 0, 0.40), 0 0 16px var(--theme-glow, rgba(255, 38, 63, 0.10)), inset 0 1.5px 1.5px rgba(255, 255, 255, 0.22)",
          }}
        >
          <div
            className="w-9 h-9 rounded-xl flex items-center justify-center shrink-0 border mt-0.5 shadow-inner"
            style={{
              background: "linear-gradient(135deg, rgba(255, 38, 63, 0.25) 0%, rgba(255, 38, 63, 0.10) 100%)",
              borderColor: "rgba(255, 38, 63, 0.45)",
              color: "#ff4d64",
            }}
          >
            <MapPin className="w-4 h-4" />
          </div>
          <div className="text-xs">
            <strong className="block font-bold text-white tracking-wide">
              Campus LAN & Finals Arena Venue
            </strong>
            <p className="mt-1 leading-relaxed font-medium text-neutral-300">
              Academic Block 4, Ground Floor Esports Lab & Station Arena, Delhi Technological University (DTU), Shahbad Daulatpur, Main Bawana Road, Delhi 110042.
            </p>
          </div>
        </div>

        {/* Quick Query Dispatch Form (Floating Frosted Glass) */}
        <form
          onSubmit={handleSubmitInquiry}
          className="p-4 sm:p-5 rounded-2xl border space-y-4 shadow-md"
          style={{
            background: "linear-gradient(180deg, rgba(0, 0, 0, 0.16) 0%, rgba(255, 255, 255, 0.04) 100%)",
            borderColor: "rgba(255, 255, 255, 0.14)",
            backdropFilter: "blur(24px) saturate(190%)",
            WebkitBackdropFilter: "blur(24px) saturate(190%)",
            boxShadow:
              "0 8px 24px -4px rgba(0, 0, 0, 0.40), 0 0 20px var(--theme-glow, rgba(255, 38, 63, 0.10)), inset 0 1.5px 1.5px rgba(255, 255, 255, 0.22)",
          }}
        >
          <div className="flex items-center justify-between">
            <h4 className="text-xs font-bold flex items-center gap-2 text-white">
              <Send className="w-3.5 h-3.5 text-rose-500" />
              Send Direct Message to Organizers
            </h4>
            <span className="text-[10px] font-mono text-neutral-400">2-Hour Campus Response SLA</span>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="text-[11px] font-semibold text-neutral-300 block mb-1">Your Name</label>
              <input
                type="text"
                required
                placeholder="e.g. Priyansh Malhotra"
                value={name}
                onChange={(e) => setName(e.target.value)}
                className="w-full px-3 py-2 text-xs rounded-xl text-white outline-none transition"
                style={{
                  background: "rgba(8, 14, 22, 0.65)",
                  border: "1px solid rgba(255, 255, 255, 0.16)",
                  backdropFilter: "blur(16px)",
                  boxShadow: "inset 0 1.5px 2px rgba(0, 0, 0, 0.4)",
                }}
              />
            </div>
            <div>
              <label className="text-[11px] font-semibold text-neutral-300 block mb-1">DTU Roll No / Branch</label>
              <input
                type="text"
                required
                placeholder="e.g. 2K22/CO/345"
                value={rollNo}
                onChange={(e) => setRollNo(e.target.value)}
                className="w-full px-3 py-2 text-xs font-mono rounded-xl text-white outline-none transition"
                style={{
                  background: "rgba(8, 14, 22, 0.65)",
                  border: "1px solid rgba(255, 255, 255, 0.16)",
                  backdropFilter: "blur(16px)",
                  boxShadow: "inset 0 1.5px 2px rgba(0, 0, 0, 0.4)",
                }}
              />
            </div>
          </div>

          <div>
            <label className="text-[11px] font-semibold text-neutral-300 block mb-1">Inquiry Category</label>
            <select
              value={category}
              onChange={(e) => setCategory(e.target.value)}
              className="w-full px-3 py-2 text-xs rounded-xl text-white outline-none transition"
              style={{
                background: "rgba(8, 14, 22, 0.85)",
                border: "1px solid rgba(255, 255, 255, 0.16)",
                backdropFilter: "blur(16px)",
                boxShadow: "inset 0 1.5px 2px rgba(0, 0, 0, 0.4)",
              }}
            >
              <option value="Tournament Rules & Matches">Tournament Rules & Match Disputes</option>
              <option value="Station & Hardware Access">Station & Hardware Access</option>
              <option value="Roster & Team Registration">Roster & Team Registration</option>
              <option value="Broadcast & Stream Casting">Broadcast & Stream Casting</option>
              <option value="Sponsorship & College Partnership">Sponsorship & College Partnership</option>
            </select>
          </div>

          <div>
            <label className="text-[11px] font-semibold text-neutral-300 block mb-1">Message</label>
            <textarea
              required
              rows={2}
              placeholder="Describe your inquiry or match issue..."
              value={message}
              onChange={(e) => setMessage(e.target.value)}
              className="w-full px-3 py-2 text-xs rounded-xl text-white outline-none transition resize-none"
              style={{
                background: "rgba(8, 14, 22, 0.65)",
                border: "1px solid rgba(255, 255, 255, 0.16)",
                backdropFilter: "blur(16px)",
                boxShadow: "inset 0 1.5px 2px rgba(0, 0, 0, 0.4)",
              }}
            />
          </div>

          {formSubmitted && (
            <div
              className="p-3 rounded-xl border text-xs flex items-center gap-2"
              style={{
                background: "linear-gradient(135deg, rgba(16, 185, 129, 0.22) 0%, rgba(16, 185, 129, 0.10) 100%)",
                borderColor: "rgba(16, 185, 129, 0.50)",
                color: "#34d399",
                boxShadow: "0 4px 16px rgba(16, 185, 129, 0.2), inset 0 1px 1px rgba(255, 255, 255, 0.25)",
              }}
            >
              <CheckCircle2 className="w-4 h-4 shrink-0 text-emerald-400" />
              <span className="text-white">
                Inquiry dispatched to {OFFICIAL_PLATFORM_EMAIL}! An organizer will contact you via WhatsApp / email shortly.
              </span>
            </div>
          )}

          <div className="flex justify-end pt-1">
            <button
              type="submit"
              disabled={formSubmitted}
              className="px-5 py-2 rounded-xl text-xs font-bold text-white transition-all duration-200 hover:scale-105 disabled:opacity-50"
              style={{
                background: "linear-gradient(135deg, #ff263f 0%, #d8142c 100%)",
                borderColor: "rgba(255, 255, 255, 0.35)",
                boxShadow: "0 4px 16px rgba(255, 38, 63, 0.45), inset 0 1.5px 1.5px rgba(255, 255, 255, 0.35)",
              }}
            >
              Submit Inquiry
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
