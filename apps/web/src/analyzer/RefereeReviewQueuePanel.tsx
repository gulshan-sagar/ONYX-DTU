import { useEffect, useState } from "react";
import { CheckCircle2, XCircle, RefreshCw, ShieldCheck, Clock, AlertCircle } from "lucide-react";

interface MatchSubmission {
  id: string;
  game: string;
  reportedScore: Record<string, unknown>;
  aiSummary: Record<string, unknown>;
  notes: string | null;
  status: "pending" | "approved" | "rejected";
  submittedByUserId: string;
  reviewedByUserId: string | null;
  reviewNotes: string | null;
  createdAt: string;
}

interface RefereeReviewQueuePanelProps {
  apiUrl: string;
  organisationId: string;
}

export function RefereeReviewQueuePanel({
  apiUrl,
  organisationId,
}: RefereeReviewQueuePanelProps) {
  const [submissions, setSubmissions] = useState<MatchSubmission[]>([]);
  const [canReview, setCanReview] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);

  const loadSubmissions = async () => {
    if (!organisationId) return;
    try {
      setLoading(true);
      setError(null);
      const res = await fetch(
        `${apiUrl}/api/organisations/${organisationId}/analytics/match-submissions`,
        { credentials: "include" },
      );
      const data = await res.json().catch(() => null);
      if (!res.ok) {
        throw new Error(data?.error || `HTTP ${res.status}`);
      }
      setSubmissions(Array.isArray(data?.submissions) ? data.submissions : []);
      setCanReview(Boolean(data?.canReview));
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to load review queue");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadSubmissions();
  }, [apiUrl, organisationId]);

  const handleReview = async (id: string, decision: "approved" | "rejected") => {
    try {
      setBusyId(id);
      setError(null);
      const res = await fetch(
        `${apiUrl}/api/organisations/${organisationId}/analytics/match-submissions/${id}/review`,
        {
          method: "POST",
          credentials: "include",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            decision,
            reviewNotes:
              decision === "approved"
                ? "Verified via Referee Review Queue."
                : "Rejected via Referee Review Queue.",
          }),
        },
      );
      const data = await res.json().catch(() => null);
      if (!res.ok) {
        throw new Error(data?.error || `Review failed (HTTP ${res.status})`);
      }
      await loadSubmissions();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to submit review");
    } finally {
      setBusyId(null);
    }
  };

  return (
    <div className="onyx-card mt-8 p-5 sm:p-6 space-y-4">
      <div className="flex items-center justify-between gap-3 flex-wrap">
        <div className="min-w-0">
          <h3 className="text-sm font-bold text-[var(--onyx-text-primary)] flex items-center gap-2">
            <ShieldCheck className="w-4 h-4 text-[var(--onyx-accent)]" />
            {canReview ? "Referee Review Queue" : "My Submitted Match Claims"}
          </h3>
          <p className="text-[11px] text-[var(--onyx-text-secondary)] mt-0.5">
            {canReview
              ? "Review screenshot-backed match claims stored in Postgres. To update verified Elo and brackets, record the official score for that exact match inside the Matches module."
              : "Track the verification status of your submitted match screenshots. Leaderboard Elo only updates once an official approves the match result."}
          </p>
        </div>
        <button
          type="button"
          onClick={loadSubmissions}
          disabled={loading}
          className="onyx-btn-secondary text-xs px-3 py-1.5 flex items-center gap-1.5"
        >
          <RefreshCw className={`w-3.5 h-3.5 ${loading ? "animate-spin" : ""}`} />
          Refresh
        </button>
      </div>

      {error && (
        <div className="p-3 rounded-xl text-xs flex items-center gap-2 bg-[var(--onyx-error-bg)] border border-[var(--onyx-error-border)] text-[var(--onyx-error)]">
          <AlertCircle className="w-4 h-4 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {submissions.length === 0 && !loading ? (
        <div
          className="p-6 text-center rounded-2xl border border-dashed text-xs text-[var(--onyx-text-secondary)]"
          style={{
            background: "color-mix(in srgb, var(--onyx-text-primary) 3%, transparent)",
            borderColor: "color-mix(in srgb, var(--onyx-text-primary) 14%, transparent)",
          }}
        >
          <Clock className="w-5 h-5 mx-auto mb-1.5 opacity-50" />
          No match submissions in the queue yet.
        </div>
      ) : (
        <div className="space-y-2.5">
          {submissions.map((sub) => {
            const score = sub.reportedScore || {};
            const winner = String(score.winnerName || "Player 1");
            const opponent = String(score.opponentName || "Player 2");
            const p1 = score.playerScore ?? "?";
            const p2 = score.opponentScore ?? "?";
            return (
              <div
                key={sub.id}
                className="p-3.5 rounded-2xl border flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs transition"
                style={{
                  background: "color-mix(in srgb, var(--onyx-text-primary) 4%, transparent)",
                  borderColor: "color-mix(in srgb, var(--onyx-text-primary) 10%, transparent)",
                }}
              >
                <div className="space-y-0.5 min-w-0">
                  <div className="flex items-center gap-2 flex-wrap">
                    <span className="font-bold text-[var(--onyx-text-primary)] truncate">
                      {winner} vs {opponent} ({String(p1)}–{String(p2)})
                    </span>
                    <span
                      className="uppercase font-mono text-[10px] px-2 py-0.5 rounded-full border text-[var(--onyx-text-secondary)]"
                      style={{
                        background: "color-mix(in srgb, var(--onyx-text-primary) 5%, transparent)",
                        borderColor: "color-mix(in srgb, var(--onyx-text-primary) 12%, transparent)",
                      }}
                    >
                      {sub.game}
                    </span>
                    <span
                      className={`uppercase font-mono text-[10px] px-2 py-0.5 rounded font-bold ${
                        sub.status === "approved"
                          ? "bg-[var(--onyx-success-bg)] text-[var(--onyx-success)]"
                          : sub.status === "rejected"
                            ? "bg-[var(--onyx-error-bg)] text-[var(--onyx-error)]"
                            : "bg-[var(--onyx-warning-bg)] text-[var(--onyx-warning)]"
                      }`}
                    >
                      {sub.status}
                    </span>
                  </div>
                  {sub.notes && (
                    <p className="text-[11px] text-[var(--onyx-text-secondary)] truncate">
                      {sub.notes}
                    </p>
                  )}
                </div>

                {canReview && sub.status === "pending" && (
                  <div className="flex items-center gap-2 shrink-0">
                    <button
                      type="button"
                      disabled={busyId === sub.id}
                      onClick={() => handleReview(sub.id, "approved")}
                      className="onyx-btn-primary text-[11px] px-3 py-1.5 flex items-center gap-1"
                    >
                      <CheckCircle2 className="w-3.5 h-3.5" />
                      Approve
                    </button>
                    <button
                      type="button"
                      disabled={busyId === sub.id}
                      onClick={() => handleReview(sub.id, "rejected")}
                      className="onyx-btn-danger text-[11px] px-3 py-1.5 flex items-center gap-1"
                    >
                      <XCircle className="w-3.5 h-3.5" />
                      Reject
                    </button>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
