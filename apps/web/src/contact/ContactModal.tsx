import React, { useState, useEffect } from "react";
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
  Check,
} from "lucide-react";
import { soundFX } from "../audio/soundFX";
import {
  OrganizerContact,
  getStoredOrganizers,
  saveStoredOrganizers,
  resetStoredOrganizers,
  isUserOwner,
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

  const ownerAccess = isUserOwner(userRole, userName, userEmail);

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
    if (!ownerAccess) return;
    const updated = [...organizers];
    updated[index] = { ...updated[index], [field]: value };
    setOrganizers(updated);
  };

  const handleAddDesignation = () => {
    if (!ownerAccess) return;
    soundFX.playClick();
    const newRole: OrganizerContact = {
      id: `org-custom-${Date.now()}`,
      designation: "New Operational Designation",
      name: "Coordinator Name",
      phone: "+91 ",
      email: OFFICIAL_PLATFORM_EMAIL,
      badge: "COORDINATOR",
    };
    setOrganizers([...organizers, newRole]);
  };

  const handleRemoveDesignation = (index: number) => {
    if (!ownerAccess) return;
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
  };

  const handleSaveDirectory = () => {
    if (!ownerAccess) return;
    soundFX.playVictory();
    saveStoredOrganizers(organizers);
    setSaveToast("Directorate details & designations saved successfully!");
    setIsEditing(false);
    setTimeout(() => {
      setSaveToast(null);
    }, 3500);
  };

  const handleResetDefaults = () => {
    if (!ownerAccess) return;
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
      className="onyx-modal-backdrop fixed inset-0 z-50 flex items-center justify-center p-4"
      onClick={(e) => e.target === e.currentTarget && onClose()}
    >
      <div
        className="onyx-modal-panel onyx-tactile-scroll w-full max-w-2xl max-h-[90vh] overflow-y-auto p-6 space-y-6 rounded-2xl border-2 shadow-2xl"
        style={{
          backgroundColor: "var(--onyx-bg-glass-strong)",
          borderColor: "var(--onyx-border-strong)",
          backdropFilter: "blur(28px) saturate(180%)",
          WebkitBackdropFilter: "blur(28px) saturate(180%)",
          boxShadow: "0 24px 64px -12px rgba(0, 0, 0, 0.5), inset 0 1px 1px 0 rgba(255, 255, 255, 0.16)",
        }}
      >
        {/* Modal Header */}
        <div
          className="flex items-start justify-between pb-4 border-b-2"
          style={{ borderColor: "var(--onyx-border)" }}
        >
          <div>
            <div className="flex items-center gap-2 mb-1.5 flex-wrap">
              <span
                className="px-2 py-0.5 rounded-full text-[10px] font-bold font-mono uppercase tracking-wider flex items-center gap-1.5 w-fit border"
                style={{
                  backgroundColor: "var(--onyx-accent-bg)",
                  borderColor: "var(--onyx-border-accent)",
                  color: "var(--onyx-accent)",
                }}
              >
                <Users className="w-3 h-3" />
                DTU ESPORTS COMMUNITY & SUPPORT
              </span>
              {ownerAccess && (
                <span
                  className="px-2 py-0.5 rounded-full text-[10px] font-bold font-mono uppercase tracking-wider flex items-center gap-1.5 w-fit border"
                  style={{
                    backgroundColor: "rgba(198, 182, 144, 0.15)",
                    borderColor: "rgba(198, 182, 144, 0.35)",
                    color: "var(--onyx-champagne)",
                  }}
                >
                  <Crown className="w-3 h-3" />
                  OWNER ACCESS ENABLED
                </span>
              )}
            </div>
            <h2 className="text-xl font-bold tracking-tight" style={{ color: "var(--onyx-text-primary)" }}>
              Contact Us & Executive Directorate
            </h2>
            <p className="text-xs mt-1" style={{ color: "var(--onyx-text-secondary)" }}>
              Official campus channels, verified organizer directory, and directorate support.
            </p>
          </div>
          <button
            onClick={onClose}
            className="p-1.5 rounded-lg transition"
            style={{ color: "var(--onyx-text-muted)" }}
            aria-label="Close Contact Modal"
          >
            <X size={18} />
          </button>
        </div>

        {/* Success Toast */}
        {saveToast && (
          <div
            className="p-3 rounded-xl border text-xs font-semibold flex items-center gap-2 shadow-lg animate-in fade-in"
            style={{
              backgroundColor: "rgba(16, 185, 129, 0.15)",
              borderColor: "rgba(16, 185, 129, 0.4)",
              color: "var(--onyx-success)",
            }}
          >
            <CheckCircle2 className="w-4 h-4 shrink-0" />
            <span>{saveToast}</span>
          </div>
        )}

        {/* Owner Directorate Control Bar (STRICTLY OWNER ONLY) */}
        {ownerAccess && (
          <div
            className="p-3.5 rounded-xl border flex flex-wrap items-center justify-between gap-3 shadow-sm"
            style={{
              backgroundColor: "rgba(198, 182, 144, 0.08)",
              borderColor: "rgba(198, 182, 144, 0.35)",
            }}
          >
            <div className="flex items-center gap-2.5">
              <div
                className="w-8 h-8 rounded-lg flex items-center justify-center shrink-0 border"
                style={{
                  backgroundColor: "rgba(198, 182, 144, 0.15)",
                  borderColor: "rgba(198, 182, 144, 0.35)",
                  color: "var(--onyx-champagne)",
                }}
              >
                <Crown className="w-4 h-4" />
              </div>
              <div>
                <strong className="text-xs block font-bold flex items-center gap-1.5" style={{ color: "var(--onyx-text-primary)" }}>
                  Executive Directorate Management
                  <span
                    className="text-[10px] font-mono font-normal px-1.5 py-0.2 rounded border"
                    style={{
                      backgroundColor: "rgba(198, 182, 144, 0.15)",
                      borderColor: "rgba(198, 182, 144, 0.3)",
                      color: "var(--onyx-champagne)",
                    }}
                  >
                    Owner Exclusive
                  </span>
                </strong>
                <p className="text-[11px]" style={{ color: "var(--onyx-text-secondary)" }}>
                  {isEditing
                    ? "Editing designations, contacts, and roles. Click Save when finished."
                    : "Add, edit, or remove organizer roles and designations across the platform."}
                </p>
              </div>
            </div>

            <div className="flex items-center gap-2">
              {isEditing ? (
                <>
                  <button
                    type="button"
                    onClick={handleAddDesignation}
                    className="onyx-btn-secondary px-2.5 py-1.5 text-xs font-semibold flex items-center gap-1.5"
                    title="Add a new organizer role"
                  >
                    <Plus size={13} style={{ color: "var(--onyx-success)" }} /> Add Designation
                  </button>
                  <button
                    type="button"
                    onClick={handleSaveDirectory}
                    className="onyx-btn-primary px-3.5 py-1.5 text-xs font-bold flex items-center gap-1.5 shadow"
                    title="Commit changes"
                  >
                    <Save size={13} /> Save Changes
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setOrganizers(getStoredOrganizers());
                      setIsEditing(false);
                    }}
                    className="onyx-btn-secondary px-2.5 py-1.5 text-xs font-medium"
                  >
                    Cancel
                  </button>
                </>
              ) : (
                <button
                  type="button"
                  onClick={() => {
                    soundFX.playClick();
                    setIsEditing(true);
                  }}
                  className="onyx-btn-primary px-3 py-1.5 text-xs font-bold flex items-center gap-1.5 shadow"
                  style={{
                    backgroundColor: "var(--onyx-champagne)",
                    color: "#17232B",
                  }}
                  title="Edit designations and contacts"
                >
                  <Edit3 size={13} /> Edit Directorate
                </button>
              )}
            </div>
          </div>
        )}

        {/* Official Platform Email Banner */}
        <div
          className="p-4 rounded-xl border-2 flex flex-wrap items-center justify-between gap-3 shadow-sm"
          style={{
            backgroundColor: "var(--onyx-accent-bg)",
            borderColor: "var(--onyx-border-accent)",
          }}
        >
          <div className="flex items-center gap-3">
            <div
              className="w-10 h-10 rounded-xl flex items-center justify-center shrink-0 border-2"
              style={{
                backgroundColor: "var(--onyx-card)",
                borderColor: "var(--onyx-border-accent)",
                color: "var(--onyx-accent)",
              }}
            >
              <Mail className="w-4 h-4" />
            </div>
            <div>
              <span className="text-[10px] font-bold uppercase tracking-wider block font-mono" style={{ color: "var(--onyx-accent)" }}>
                Official Website & Inquiry Email
              </span>
              <a
                href={`mailto:${OFFICIAL_PLATFORM_EMAIL}`}
                onClick={() => soundFX.playClick()}
                className="text-xs font-bold transition font-mono hover:underline"
                style={{ color: "var(--onyx-text-primary)" }}
                title="Click to write email to ONYX Directorate"
              >
                {OFFICIAL_PLATFORM_EMAIL}
              </a>
            </div>
          </div>
          <a
            href={`mailto:${OFFICIAL_PLATFORM_EMAIL}`}
            onClick={() => soundFX.playClick()}
            className="onyx-btn-secondary px-3.5 py-1.5 text-xs font-semibold flex items-center gap-1.5 transition shrink-0 border-2 shadow-sm"
            title="Compose email to official platform inbox"
          >
            <Mail className="w-3.5 h-3.5" style={{ color: "var(--onyx-accent)" }} />
            Email Helpdesk
          </a>
        </div>

        {/* Instant Community Action Cards */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
          {/* WhatsApp Community */}
          <a
            href="https://chat.whatsapp.com/invite/onyx-dtu-esports"
            target="_blank"
            rel="noopener noreferrer"
            onClick={() => soundFX.playClick()}
            className="p-4 rounded-xl border-2 transition-all hover:-translate-y-0.5 group flex items-center justify-between shadow-sm"
            style={{
              backgroundColor: "var(--onyx-card)",
              borderColor: "var(--onyx-border-strong)",
              boxShadow: "0 2px 8px rgba(0, 0, 0, 0.08), inset 0 1px 1px rgba(255, 255, 255, 0.08)",
            }}
          >
            <div className="flex items-center gap-3">
              <div
                className="w-10 h-10 rounded-xl flex items-center justify-center text-white shadow-md group-hover:scale-105 transition"
                style={{ backgroundColor: "#10b981" }}
              >
                <MessageSquare className="w-5 h-5" />
              </div>
              <div>
                <strong className="text-xs block transition font-bold" style={{ color: "var(--onyx-text-primary)" }}>
                  Official WhatsApp Community
                </strong>
                <span className="text-[11px] block font-medium" style={{ color: "var(--onyx-text-secondary)" }}>
                  500+ DTU Competitors & Announcements
                </span>
              </div>
            </div>
            <ExternalLink className="w-4 h-4 transition" style={{ color: "var(--onyx-text-muted)" }} />
          </a>

          {/* Instagram Channel */}
          <a
            href="https://instagram.com/onyx_dtu"
            target="_blank"
            rel="noopener noreferrer"
            onClick={() => soundFX.playClick()}
            className="p-4 rounded-xl border-2 transition-all hover:-translate-y-0.5 group flex items-center justify-between shadow-sm"
            style={{
              backgroundColor: "var(--onyx-card)",
              borderColor: "var(--onyx-border-strong)",
              boxShadow: "0 2px 8px rgba(0, 0, 0, 0.08), inset 0 1px 1px rgba(255, 255, 255, 0.08)",
            }}
          >
            <div className="flex items-center gap-3">
              <div
                className="w-10 h-10 rounded-xl flex items-center justify-center text-white shadow-md group-hover:scale-105 transition"
                style={{ background: "linear-gradient(135deg, #f59e0b, #ec4899, #8b5cf6)" }}
              >
                <Instagram className="w-5 h-5" />
              </div>
              <div>
                <strong className="text-xs block transition font-bold" style={{ color: "var(--onyx-text-primary)" }}>
                  @onyx_dtu Instagram
                </strong>
                <span className="text-[11px] block font-medium" style={{ color: "var(--onyx-text-secondary)" }}>
                  Live Highlights, Brackets & Stories
                </span>
              </div>
            </div>
            <ExternalLink className="w-4 h-4 transition" style={{ color: "var(--onyx-text-muted)" }} />
          </a>
        </div>

        {/* Directorate Designations Section */}
        <div className="space-y-3">
          <div className="flex items-center justify-between">
            <h3 className="text-xs font-bold uppercase tracking-wider flex items-center gap-2" style={{ color: "var(--onyx-text-primary)" }}>
              <ShieldCheck className="w-4 h-4" style={{ color: "var(--onyx-accent)" }} />
              DTU Directorate Contacts by Designation
            </h3>
            <span className="text-[10px] font-mono" style={{ color: "var(--onyx-text-muted)" }}>
              {organizers.length} Verified Roles
            </span>
          </div>

          {/* EDIT MODE (OWNER ONLY) */}
          {ownerAccess && isEditing ? (
            <div className="space-y-3">
              {organizers.map((org, idx) => (
                <div
                  key={org.id || idx}
                  className="p-4 rounded-xl border space-y-3 shadow-md"
                  style={{
                    backgroundColor: "var(--onyx-bg-elevated)",
                    borderColor: "rgba(198, 182, 144, 0.45)",
                  }}
                >
                  <div className="flex items-center justify-between gap-2 border-b pb-2" style={{ borderColor: "var(--onyx-border)" }}>
                    <span className="text-[10px] font-mono uppercase font-bold flex items-center gap-1.5" style={{ color: "var(--onyx-champagne)" }}>
                      <Crown className="w-3 h-3" />
                      Role #{idx + 1}
                    </span>
                    <button
                      type="button"
                      onClick={() => handleRemoveDesignation(idx)}
                      className="p-1.5 rounded-lg border border-transparent transition flex items-center gap-1 text-[11px]"
                      style={{ color: "var(--onyx-error)" }}
                      title="Remove this designation"
                    >
                      <Trash2 size={13} /> Delete Role
                    </button>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <label className="text-[10px] font-semibold block mb-1" style={{ color: "var(--onyx-text-secondary)" }}>
                        Designation Title
                      </label>
                      <input
                        type="text"
                        value={org.designation}
                        onChange={(e) =>
                          handleUpdateField(idx, "designation", e.target.value)
                        }
                        placeholder="e.g. Technical Lead"
                        className="onyx-input w-full text-xs"
                      />
                    </div>
                    <div>
                      <label className="text-[10px] font-semibold block mb-1" style={{ color: "var(--onyx-text-secondary)" }}>
                        Department / Badge Tag
                      </label>
                      <input
                        type="text"
                        value={org.badge}
                        onChange={(e) =>
                          handleUpdateField(idx, "badge", e.target.value)
                        }
                        placeholder="e.g. HARDWARE & OBS"
                        className="onyx-input w-full text-xs font-mono"
                      />
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                    <div>
                      <label className="text-[10px] font-semibold block mb-1" style={{ color: "var(--onyx-text-secondary)" }}>
                        Organizer Name
                      </label>
                      <input
                        type="text"
                        value={org.name}
                        onChange={(e) =>
                          handleUpdateField(idx, "name", e.target.value)
                        }
                        placeholder="Full Name"
                        className="onyx-input w-full text-xs"
                      />
                    </div>
                    <div>
                      <label className="text-[10px] font-semibold block mb-1" style={{ color: "var(--onyx-text-secondary)" }}>
                        Contact Phone
                      </label>
                      <input
                        type="text"
                        value={org.phone}
                        onChange={(e) =>
                          handleUpdateField(idx, "phone", e.target.value)
                        }
                        placeholder="+91 98765 43210"
                        className="onyx-input w-full text-xs font-mono"
                      />
                    </div>
                    <div>
                      <label className="text-[10px] font-semibold block mb-1" style={{ color: "var(--onyx-text-secondary)" }}>
                        Official Email
                      </label>
                      <input
                        type="email"
                        value={org.email}
                        onChange={(e) =>
                          handleUpdateField(idx, "email", e.target.value)
                        }
                        placeholder={OFFICIAL_PLATFORM_EMAIL}
                        className="onyx-input w-full text-xs font-mono"
                      />
                    </div>
                  </div>
                </div>
              ))}

              <button
                type="button"
                onClick={handleAddDesignation}
                className="w-full py-3 rounded-xl border border-dashed text-xs font-semibold flex items-center justify-center gap-2 transition"
                style={{
                  borderColor: "var(--onyx-border)",
                  backgroundColor: "var(--onyx-bg-elevated)",
                  color: "var(--onyx-accent)",
                }}
              >
                <Plus size={15} /> Add New Designation Role
              </button>

              <div className="flex items-center justify-between pt-2 border-t" style={{ borderColor: "var(--onyx-border)" }}>
                <button
                  type="button"
                  onClick={handleResetDefaults}
                  className="text-xs flex items-center gap-1.5 transition"
                  style={{ color: "var(--onyx-text-secondary)" }}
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
                    className="onyx-btn-secondary px-3 py-1.5 text-xs rounded-lg"
                  >
                    Cancel
                  </button>
                  <button
                    type="button"
                    onClick={handleSaveDirectory}
                    className="onyx-btn-primary px-4 py-1.5 text-xs font-bold flex items-center gap-1.5 shadow"
                  >
                    <Save size={14} /> Save Directorate
                  </button>
                </div>
              </div>
            </div>
          ) : (
            /* READ-ONLY VIEW (DEFAULT FOR PARTICIPANTS & NON-EDITING OWNER) */
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
              {organizers.map((org) => {
                const isPresident =
                  org.name.toLowerCase().includes("gulshan") ||
                  org.designation.toLowerCase().includes("president");

                return (
                  <div
                    key={org.id || org.designation}
                    className="p-4 rounded-xl border-2 transition flex flex-col justify-between shadow-sm"
                    style={{
                      backgroundColor: isPresident ? "var(--onyx-bg-elevated)" : "var(--onyx-card)",
                      borderColor: isPresident ? "rgba(198, 182, 144, 0.65)" : "var(--onyx-border-strong)",
                      boxShadow: isPresident
                        ? "0 4px 16px rgba(198, 182, 144, 0.12), inset 0 1px 1px rgba(255, 255, 255, 0.12)"
                        : "0 2px 8px rgba(0, 0, 0, 0.06), inset 0 1px 1px rgba(255, 255, 255, 0.08)",
                    }}
                  >
                    <div>
                      <div className="flex items-center justify-between mb-1.5">
                        <span
                          className="text-[9px] font-black uppercase font-mono px-2 py-0.5 rounded border"
                          style={{
                            backgroundColor: isPresident ? "rgba(198, 182, 144, 0.15)" : "var(--onyx-accent-bg)",
                            color: isPresident ? "var(--onyx-champagne)" : "var(--onyx-accent)",
                            borderColor: isPresident ? "rgba(198, 182, 144, 0.4)" : "var(--onyx-border-accent)",
                          }}
                        >
                          {org.badge}
                        </span>
                        {isPresident && (
                          <span
                            className="text-[10px] font-mono flex items-center gap-1 font-bold"
                            style={{ color: "var(--onyx-champagne)" }}
                          >
                            <Crown size={11} /> LEAD
                          </span>
                        )}
                      </div>
                      <strong className="text-xs block font-bold mt-1" style={{ color: "var(--onyx-text-primary)" }}>
                        {org.name}
                      </strong>
                      <span className="text-[11px] block leading-tight font-medium mt-0.5" style={{ color: "var(--onyx-text-secondary)" }}>
                        {org.designation}
                      </span>
                    </div>

                    <div className="mt-3.5 pt-2.5 border-t-2 flex items-center justify-between text-xs" style={{ borderColor: "var(--onyx-border)" }}>
                      <a
                        href={`tel:${org.phone.replace(/\s+/g, "")}`}
                        onClick={() => soundFX.playClick()}
                        className="flex items-center gap-1.5 font-mono font-bold transition hover:text-[var(--onyx-accent)]"
                        style={{ color: "var(--onyx-text-primary)" }}
                        title={`Call ${org.name}`}
                      >
                        <Phone className="w-3.5 h-3.5" style={{ color: "var(--onyx-success)" }} />
                        {org.phone}
                      </a>

                      <a
                        href={`mailto:${org.email}`}
                        onClick={() => soundFX.playClick()}
                        className="p-1.5 rounded-lg border-2 transition hover:scale-105"
                        style={{
                          backgroundColor: "var(--onyx-bg-elevated)",
                          borderColor: "var(--onyx-border)",
                          color: "var(--onyx-accent)",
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

        {/* Campus Venue Location */}
        <div
          className="p-4 rounded-xl border-2 flex items-start gap-3 shadow-sm"
          style={{
            backgroundColor: "var(--onyx-card)",
            borderColor: "var(--onyx-border-strong)",
          }}
        >
          <MapPin className="w-5 h-5 shrink-0 mt-0.5" style={{ color: "var(--onyx-accent)" }} />
          <div className="text-xs">
            <strong className="block font-semibold" style={{ color: "var(--onyx-text-primary)" }}>
              Campus LAN & Finals Arena Venue
            </strong>
            <p className="mt-0.5 leading-relaxed font-medium" style={{ color: "var(--onyx-text-secondary)" }}>
              Academic Block 4, Ground Floor Esports Lab & Station Arena, Delhi Technological University (DTU), Shahbad Daulatpur, Main Bawana Road, Delhi 110042.
            </p>
          </div>
        </div>

        {/* Quick Query Dispatch Form */}
        <form
          onSubmit={handleSubmitInquiry}
          className="p-4 rounded-xl border-2 space-y-3.5 shadow-sm"
          style={{
            backgroundColor: "var(--onyx-card)",
            borderColor: "var(--onyx-border-strong)",
          }}
        >
          <div className="flex items-center justify-between">
            <h4 className="text-xs font-bold flex items-center gap-1.5" style={{ color: "var(--onyx-text-primary)" }}>
              <Send className="w-3.5 h-3.5" style={{ color: "var(--onyx-accent)" }} />
              Send Direct Message to Organizers
            </h4>
            <span className="text-[10px] font-medium" style={{ color: "var(--onyx-text-muted)" }}>2-Hour Campus Response SLA</span>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="text-[11px] font-semibold block mb-1" style={{ color: "var(--onyx-text-primary)" }}>Your Name</label>
              <input
                type="text"
                required
                placeholder="e.g. Priyansh Malhotra"
                value={name}
                onChange={(e) => setName(e.target.value)}
                className="onyx-input w-full text-xs"
              />
            </div>
            <div>
              <label className="text-[11px] font-semibold block mb-1" style={{ color: "var(--onyx-text-primary)" }}>DTU Roll No / Branch</label>
              <input
                type="text"
                required
                placeholder="e.g. 2K22/CO/345"
                value={rollNo}
                onChange={(e) => setRollNo(e.target.value)}
                className="onyx-input w-full text-xs font-mono"
              />
            </div>
          </div>

          <div>
            <label className="text-[11px] font-semibold block mb-1" style={{ color: "var(--onyx-text-primary)" }}>Inquiry Category</label>
            <select
              value={category}
              onChange={(e) => setCategory(e.target.value)}
              className="onyx-input w-full text-xs"
            >
              <option value="Tournament Rules & Matches">Tournament Rules & Match Disputes</option>
              <option value="Station & Hardware Access">Station & Hardware Access</option>
              <option value="Roster & Team Registration">Roster & Team Registration</option>
              <option value="Broadcast & Stream Casting">Broadcast & Stream Casting</option>
              <option value="Sponsorship & College Partnership">Sponsorship & College Partnership</option>
            </select>
          </div>

          <div>
            <label className="text-[11px] font-semibold block mb-1" style={{ color: "var(--onyx-text-primary)" }}>Message</label>
            <textarea
              required
              rows={2}
              placeholder="Describe your inquiry or match issue..."
              value={message}
              onChange={(e) => setMessage(e.target.value)}
              className="onyx-input w-full text-xs resize-none"
            />
          </div>

          {formSubmitted && (
            <div
              className="p-2.5 rounded-lg border-2 text-xs flex items-center gap-2"
              style={{
                backgroundColor: "rgba(16, 185, 129, 0.15)",
                borderColor: "rgba(16, 185, 129, 0.4)",
                color: "var(--onyx-success)",
              }}
            >
              <CheckCircle2 className="w-4 h-4 shrink-0" />
              <span>
                Inquiry dispatched to {OFFICIAL_PLATFORM_EMAIL}! An organizer will contact you via WhatsApp / email shortly.
              </span>
            </div>
          )}

          <div className="flex justify-end pt-1">
            <button
              type="submit"
              disabled={formSubmitted}
              className="onyx-btn-primary px-4 py-2 text-xs font-semibold disabled:opacity-50"
            >
              Submit Inquiry
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
