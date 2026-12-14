"use client";

import { useCallback, useEffect, useState } from "react";
import { Star } from "lucide-react";
import { supabase } from "../../lib/supabase";

type ReplyRow = {
  id: number;
  review_id: number;
  user_id: string;
  business_id: number | null;
  parent_reply_id: number | null;
  reply_text: string;
  status: string;
  created_at: string;
  author_name: string;
  reply_type: "business" | "public_user";
  business: { id: number; name: string } | null;
  parent_review: {
    id: number;
    business_id: number;
    rating: number;
    title: string | null;
    review_text: string;
    status: string;
    created_at: string;
  } | null;
  ai_moderation: {
    model?: string;
    flagged?: boolean;
    decision?: string;
    categories?: Record<string, boolean>;
    created_at?: string;
  } | null;
  moderation_history: Array<{
    id: number;
    old_status: string;
    new_status: string;
    reason: string | null;
    created_at: string;
  }>;
};

type FilterValue = "all" | "pending" | "approved" | "hidden" | "rejected";

export default function BusinessRepliesPanel() {
  const [replies, setReplies] = useState<ReplyRow[]>([]);
  const [filter, setFilter] = useState<FilterValue>("all");
  const [reasons, setReasons] = useState<Record<number, string>>({});
  const [loading, setLoading] = useState(true);
  const [savingId, setSavingId] = useState<number | null>(null);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");

  const loadReplies = useCallback(async () => {
    setLoading(true);
    setError("");

    try {
      const {
        data: { session },
        error: sessionError,
      } = await supabase.auth.getSession();

      if (sessionError || !session?.access_token) {
        throw new Error("Please sign in again.");
      }

      const response = await fetch("/api/admin/business-replies", {
        headers: {
          Authorization: `Bearer ${session.access_token}`,
        },
        cache: "no-store",
      });

      const result = (await response.json()) as {
        replies?: ReplyRow[];
        error?: string;
      };

      if (!response.ok) {
        throw new Error(result.error || "Unable to load business replies.");
      }

      setReplies(result.replies ?? []);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Unable to load replies."
      );
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadReplies();
  }, [loadReplies]);

  async function moderateReply(
    replyId: number,
    newStatus: "approved" | "hidden" | "rejected"
  ) {
    const reason = (reasons[replyId] ?? "").trim();

    if ((newStatus === "hidden" || newStatus === "rejected") && !reason) {
      setError("Please enter a reason before hiding or rejecting a reply.");
      return;
    }

    const action = newStatus === "approved" ? "approve" : newStatus;

    if (!window.confirm(`Are you sure you want to ${action} this reply?`)) {
      return;
    }

    setSavingId(replyId);
    setError("");
    setMessage("");

    try {
      const {
        data: { session },
        error: sessionError,
      } = await supabase.auth.getSession();

      if (sessionError || !session?.access_token) {
        throw new Error("Please sign in again.");
      }

      const response = await fetch("/api/admin/business-replies", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${session.access_token}`,
        },
        body: JSON.stringify({
          reply_id: replyId,
          new_status: newStatus,
          reason,
        }),
      });

      const result = (await response.json()) as {
        success?: boolean;
        message?: string;
        error?: string;
      };

      if (!response.ok || !result.success) {
        throw new Error(result.error || "Unable to moderate this reply.");
      }

      setMessage(result.message || "Reply moderation updated.");

      setReasons((current) => {
        const next = { ...current };
        delete next[replyId];
        return next;
      });

      await loadReplies();
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Unable to moderate this reply."
      );
    } finally {
      setSavingId(null);
    }
  }

  const filteredReplies = replies.filter(
    (reply) => filter === "all" || reply.status === filter
  );

  const counts: Record<FilterValue, number> = {
    all: replies.length,
    pending: replies.filter((r) => r.status === "pending").length,
    approved: replies.filter((r) => r.status === "approved").length,
    hidden: replies.filter((r) => r.status === "hidden").length,
    rejected: replies.filter((r) => r.status === "rejected").length,
  };

  function statusStyle(status: string) {
    if (status === "approved") return "bg-green-100 text-green-800";
    if (status === "pending") return "bg-amber-100 text-amber-800";
    if (status === "hidden") return "bg-gray-200 text-gray-800";
    if (status === "rejected") return "bg-red-100 text-red-800";
    return "bg-gray-100 text-gray-700";
  }

  function decisionLabel(decision?: string) {
    if (decision === "auto_approved") return "AI Auto-approved";
    if (decision === "held_for_review") return "AI Flagged";
    if (decision === "moderation_unavailable") return "AI Unavailable";
    return "Not recorded";
  }

  return (
    <section className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-xl font-bold text-gray-900">Business Replies</h2>
          <p className="mt-1 text-sm text-gray-600">
            Public user replies and business team replies are managed together.
          </p>
        </div>

        <button
          type="button"
          onClick={() => void loadReplies()}
          disabled={loading}
          className="rounded-lg border border-gray-300 bg-white px-4 py-2 text-sm font-semibold text-gray-700 hover:bg-gray-50 disabled:opacity-50"
        >
          Refresh
        </button>
      </div>

      <div className="grid grid-cols-2 gap-3 sm:grid-cols-5">
        {(["all", "pending", "approved", "hidden", "rejected"] as FilterValue[]).map(
          (value) => (
            <button
              key={value}
              type="button"
              onClick={() => setFilter(value)}
              className={`rounded-xl border p-3 text-left ${
                filter === value
                  ? "border-green-700 bg-green-50"
                  : "border-gray-200 bg-white hover:bg-gray-50"
              }`}
            >
              <span className="block text-xs font-semibold uppercase text-gray-500">
                {value === "all" ? "All replies" : value}
              </span>
              <span className="mt-1 block text-2xl font-bold text-gray-900">
                {counts[value]}
              </span>
            </button>
          )
        )}
      </div>

      {error && (
        <div className="rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-800">
          {error}
        </div>
      )}

      {message && (
        <div className="rounded-lg border border-green-200 bg-green-50 p-3 text-sm text-green-800">
          {message}
        </div>
      )}

      {loading ? (
        <div className="rounded-xl border bg-white p-8 text-center text-gray-600">
          Loading replies...
        </div>
      ) : filteredReplies.length === 0 ? (
        <div className="rounded-xl border bg-white p-8 text-center text-gray-600">
          No replies found in this filter.
        </div>
      ) : (
        <div className="space-y-4">
          {filteredReplies.map((reply) => (
            <article
              key={reply.id}
              className="rounded-xl border border-gray-200 bg-white p-4 shadow-sm sm:p-5"
            >
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <div className="flex flex-wrap items-center gap-2">
                    <span
                      className={`rounded-full px-3 py-1 text-xs font-bold ${
                        reply.reply_type === "business"
                          ? "bg-blue-100 text-blue-800"
                          : "bg-purple-100 text-purple-800"
                      }`}
                    >
                      {reply.reply_type === "business"
                        ? "Business Reply"
                        : "Public User Reply"}
                    </span>

                    <span
                      className={`rounded-full px-3 py-1 text-xs font-bold ${statusStyle(
                        reply.status
                      )}`}
                    >
                      Reply: {reply.status}
                    </span>
                  </div>

                  <p className="mt-3 font-bold text-gray-900">
                    {reply.author_name}
                  </p>

                  {reply.business && (
                    <p className="text-sm text-gray-600">
                      Business: {reply.business.name}
                    </p>
                  )}

                  <p className="mt-1 text-xs text-gray-500">
                    {new Date(reply.created_at).toLocaleString()}
                    {" | "}Reply #{reply.id}
                  </p>
                </div>

                <div className="min-w-[180px] rounded-lg border border-gray-200 bg-gray-50 px-3 py-2 text-xs">
                  <p className="font-semibold text-gray-500">AI moderation decision</p>
                  <span className={`mt-2 inline-flex rounded-full px-2.5 py-1 font-bold ${
                    reply.ai_moderation?.decision === "auto_approved"
                      ? "bg-green-100 text-green-800"
                      : reply.ai_moderation?.decision === "held_for_review"
                      ? "bg-amber-100 text-amber-800"
                      : "bg-gray-200 text-gray-700"
                  }`}>
                    {decisionLabel(reply.ai_moderation?.decision)}
                  </span>
                  {reply.ai_moderation?.model && (
                    <p className="mt-2 text-gray-500">
                      {reply.ai_moderation.model}
                    </p>
                  )}
                </div>
              </div>

              <div className="mt-4 rounded-lg bg-gray-50 p-4">
                <p className="mb-2 text-xs font-bold uppercase text-gray-500">
                  Reply text
                </p>
                <p className="whitespace-pre-wrap break-words text-sm leading-6 text-gray-800">
                  {reply.reply_text}
                </p>
              </div>

              {reply.parent_review && (
                <div className="mt-4 rounded-lg border border-gray-200 p-4">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <p className="text-xs font-bold uppercase text-gray-500">
                      Parent customer review
                    </p>
                    <span
                      className={`rounded-full px-2 py-1 text-xs font-semibold ${statusStyle(
                        reply.parent_review.status
                      )}`}
                    >
                      Review: {reply.parent_review.status}
                    </span>
                  </div>

                  <p className="mt-2 font-semibold text-gray-900">
                    {reply.parent_review.title || "Customer Review"}
                  </p>

                  <p className="mt-2 whitespace-pre-wrap text-sm leading-6 text-gray-700">
                    {reply.parent_review.review_text}
                  </p>

                  <p className="mt-2 text-xs text-gray-500">
                    <Star className="mr-1 inline-block h-4 w-4 fill-amber-400 text-amber-500" aria-hidden="true" />{ " " }Rating: {reply.parent_review.rating}/5
                  </p>
                </div>
              )}

              {reply.parent_reply_id !== null && (
                <p className="mt-3 text-xs text-gray-500">
                  This is a reply in an existing reply thread.
                  Parent reply ID: {reply.parent_reply_id}
                </p>
              )}

              {reply.moderation_history.length > 0 && (
                <details className="mt-4">
                  <summary className="cursor-pointer text-sm font-semibold text-gray-700">
                    Moderation history ({reply.moderation_history.length})
                  </summary>

                  <div className="mt-2 space-y-2">
                    {reply.moderation_history.map((entry) => (
                      <div
                        key={entry.id}
                        className="rounded-lg bg-gray-50 p-3 text-xs text-gray-700"
                      >
                        <p className="font-semibold">
                          {entry.old_status} → {entry.new_status}
                        </p>
                        {entry.reason && <p className="mt-1">Reason: {entry.reason}</p>}
                        <p className="mt-1 text-gray-500">
                          {new Date(entry.created_at).toLocaleString()}
                        </p>
                      </div>
                    ))}
                  </div>
                </details>
              )}

              {reply.status !== "approved" || reply.status === "approved" ? (
                <div className="mt-4 space-y-3">
                  <div>
                    <label
                      htmlFor={`reply-reason-${reply.id}`}
                      className="mb-1 block text-xs font-semibold text-gray-600"
                    >
                      Moderation reason (required for Hide / Reject)
                    </label>
                    <textarea
                      id={`reply-reason-${reply.id}`}
                      value={reasons[reply.id] ?? ""}
                      onChange={(event) =>
                        setReasons((current) => ({
                          ...current,
                          [reply.id]: event.target.value,
                        }))
                      }
                      rows={2}
                      maxLength={2000}
                      placeholder="Enter a reason when hiding or rejecting..."
                      className="w-full rounded-lg border border-gray-300 p-3 text-sm text-gray-900 outline-none focus:border-green-600"
                    />
                  </div>

                  <div className="flex flex-wrap gap-2">
                    {reply.status !== "approved" && (
                      <button
                        type="button"
                        disabled={savingId === reply.id}
                        onClick={() => void moderateReply(reply.id, "approved")}
                        className="rounded-lg bg-green-700 px-4 py-2 text-sm font-semibold text-white hover:bg-green-800 disabled:opacity-50"
                      >
                        Approve
                      </button>
                    )}

                    {reply.status !== "hidden" && (
                      <button
                        type="button"
                        disabled={savingId === reply.id}
                        onClick={() => void moderateReply(reply.id, "hidden")}
                        className="rounded-lg bg-gray-700 px-4 py-2 text-sm font-semibold text-white hover:bg-gray-800 disabled:opacity-50"
                      >
                        Hide
                      </button>
                    )}

                    {reply.status !== "rejected" && (
                      <button
                        type="button"
                        disabled={savingId === reply.id}
                        onClick={() => void moderateReply(reply.id, "rejected")}
                        className="rounded-lg bg-red-700 px-4 py-2 text-sm font-semibold text-white hover:bg-red-800 disabled:opacity-50"
                      >
                        Reject
                      </button>
                    )}
                  </div>
                </div>
              ) : null}
            </article>
          ))}
        </div>
      )}
    </section>
  );
}