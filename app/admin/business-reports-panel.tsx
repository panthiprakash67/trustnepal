"use client";

import { useCallback, useEffect, useState } from "react";
import { supabase } from "../../lib/supabase";

type ReportStatus = "pending" | "reviewed" | "resolved" | "dismissed";

type BusinessReport = {
  id: number;
  business_id: number;
  reason: string;
  details: string | null;
  status: ReportStatus;
  admin_notes: string | null;
  reviewed_at: string | null;
  created_at: string;
  business: {
    id: number;
    name: string;
    slug: string;
    location: string | null;
  } | null;
};

const reasonLabels: Record<string, string> = {
  fake_or_misleading: "Fake or misleading business",
  incorrect_information: "Incorrect business information",
  permanently_closed: "Business permanently closed",
  fraud_or_scam: "Fraud or scam",
  inappropriate_content: "Inappropriate content",
  other: "Other",
};

function formatDate(value: string | null) {
  if (!value) return "Not available";
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? "Not available" : date.toLocaleString();
}

function statusStyle(status: ReportStatus) {
  if (status === "resolved") return "bg-green-100 text-green-800";
  if (status === "dismissed") return "bg-gray-200 text-gray-700";
  if (status === "reviewed") return "bg-blue-100 text-blue-800";
  return "bg-yellow-100 text-yellow-800";
}

export default function BusinessReportsPanel() {
  const [reports, setReports] = useState<BusinessReport[]>([]);
  const [notes, setNotes] = useState<Record<number, string>>({});
  const [filter, setFilter] = useState<"all" | ReportStatus>("pending");
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [busyId, setBusyId] = useState<number | null>(null);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");

  const loadReports = useCallback(async (showLoader = true) => {
    if (showLoader) setLoading(true);
    setError("");

    try {
      const {
        data: { session },
        error: sessionError,
      } = await supabase.auth.getSession();

      if (sessionError) throw sessionError;
      if (!session?.access_token) {
        throw new Error("Your login session has expired. Please log in again.");
      }

      const response = await fetch("/api/admin/business-reports", {
        headers: {
          Authorization: `Bearer ${session.access_token}`,
        },
        cache: "no-store",
      });

      const result = await response.json();

      if (!response.ok) {
        throw new Error(result.error || "Unable to load business reports.");
      }

      setReports(result.reports || []);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Unable to load business reports."
      );
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    void loadReports();
  }, [loadReports]);

  async function updateReport(reportId: number, status: ReportStatus) {
    const action =
      status === "reviewed"
        ? "mark this report as reviewed"
        : status === "resolved"
          ? "mark this report as resolved"
          : "dismiss this report";

    if (!window.confirm(`Are you sure you want to ${action}?`)) return;

    setBusyId(reportId);
    setError("");
    setMessage("");

    try {
      const {
        data: { session },
        error: sessionError,
      } = await supabase.auth.getSession();

      if (sessionError) throw sessionError;
      if (!session?.access_token) {
        throw new Error("Your login session has expired. Please log in again.");
      }

      const response = await fetch("/api/admin/business-reports", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${session.access_token}`,
        },
        body: JSON.stringify({
          report_id: reportId,
          status,
          admin_notes: notes[reportId] || "",
        }),
      });

      const result = await response.json();

      if (!response.ok) {
        throw new Error(result.error || "Unable to update this report.");
      }

      setMessage(result.message || "Report updated successfully.");

      setNotes((current) => {
        const next = { ...current };
        delete next[reportId];
        return next;
      });

      await loadReports(false);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Unable to update this report."
      );
    } finally {
      setBusyId(null);
    }
  }

  const pendingCount = reports.filter((report) => report.status === "pending").length;
  const visibleReports =
    filter === "all"
      ? reports
      : reports.filter((report) => report.status === filter);

  return (
    <section className="mt-6 space-y-5">
      <div className="rounded-xl border border-gray-200 bg-white p-5 shadow-sm">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-xl font-bold text-gray-900">Business Reports</h2>
            <p className="mt-1 text-sm text-gray-600">
              Review reports submitted about businesses on The Trust Nepal.
            </p>
          </div>

          <button
            type="button"
            disabled={refreshing || loading}
            onClick={() => {
              setRefreshing(true);
              void loadReports(false);
            }}
            className="rounded-lg border border-gray-300 px-4 py-2 text-sm font-semibold text-gray-700 hover:bg-gray-50 disabled:opacity-50"
          >
            {refreshing ? "Refreshing..." : "Refresh Reports"}
          </button>
        </div>

        <div className="mt-4 grid gap-3 sm:grid-cols-2">
          <div className="rounded-lg bg-yellow-50 p-4">
            <p className="text-sm font-medium text-yellow-800">Pending Reports</p>
            <p className="mt-1 text-2xl font-bold text-yellow-900">{pendingCount}</p>
          </div>
          <div className="rounded-lg bg-gray-50 p-4">
            <p className="text-sm font-medium text-gray-700">Total Reports</p>
            <p className="mt-1 text-2xl font-bold text-gray-900">{reports.length}</p>
          </div>
        </div>

        <div className="mt-4 flex flex-wrap gap-2">
          {(["pending", "reviewed", "resolved", "dismissed", "all"] as const).map((item) => (
            <button
              key={item}
              type="button"
              onClick={() => setFilter(item)}
              className={`rounded-lg px-4 py-2 text-sm font-semibold capitalize ${
                filter === item
                  ? "bg-green-700 text-white"
                  : "bg-gray-100 text-gray-700 hover:bg-gray-200"
              }`}
            >
              {item === "all" ? "All Reports" : item}
            </button>
          ))}
        </div>
      </div>

      {message && (
        <div className="rounded-lg border border-green-200 bg-green-50 p-4 text-sm text-green-800">
          {message}
        </div>
      )}

      {error && (
        <div className="rounded-lg border border-red-200 bg-red-50 p-4 text-sm text-red-800">
          {error}
        </div>
      )}

      {loading ? (
        <div className="rounded-xl border border-gray-200 bg-white p-10 text-center text-sm text-gray-600">
          Loading business reports...
        </div>
      ) : visibleReports.length === 0 ? (
        <div className="rounded-xl border border-gray-200 bg-white p-8 text-center text-sm text-gray-500">
          No reports found in this section.
        </div>
      ) : (
        <div className="space-y-4">
          {visibleReports.map((report) => (
            <article
              key={report.id}
              className="rounded-xl border border-gray-200 bg-white p-5 shadow-sm"
            >
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <p className="text-xs font-semibold uppercase tracking-wide text-gray-500">
                    Report #{report.id} · Business #{report.business_id}
                  </p>
                  <h3 className="mt-2 text-lg font-bold text-gray-900">
                    {report.business?.name || `Business #${report.business_id}`}
                  </h3>
                  {report.business?.slug && (
                    <a
                      href={`/business/${report.business.slug}`}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="mt-1 inline-block text-sm font-semibold text-green-700 hover:underline"
                    >
                      View Business Profile
                    </a>
                  )}
                  <p className="mt-2 text-xs text-gray-500">
                    Submitted: {formatDate(report.created_at)}
                  </p>
                </div>

                <span className={`rounded-full px-3 py-1 text-xs font-bold capitalize ${statusStyle(report.status)}`}>
                  {report.status}
                </span>
              </div>

              <div className="mt-4 rounded-lg bg-gray-50 p-4">
                <p className="text-xs font-semibold uppercase tracking-wide text-gray-500">
                  Report Reason
                </p>
                <p className="mt-1 text-sm font-bold text-gray-900">
                  {reasonLabels[report.reason] || report.reason}
                </p>

                {report.details && (
                  <>
                    <p className="mt-4 text-xs font-semibold uppercase tracking-wide text-gray-500">
                      Additional Details
                    </p>
                    <p className="mt-1 whitespace-pre-wrap break-words text-sm text-gray-800">
                      {report.details}
                    </p>
                  </>
                )}

                {report.business?.location && (
                  <>
                    <p className="mt-4 text-xs font-semibold uppercase tracking-wide text-gray-500">
                      Business Location
                    </p>
                    <p className="mt-1 text-sm text-gray-800">{report.business.location}</p>
                  </>
                )}
              </div>

              {report.admin_notes && (
                <div className="mt-4 rounded-lg border border-gray-200 p-3">
                  <p className="text-xs font-semibold uppercase text-gray-500">Previous Admin Notes</p>
                  <p className="mt-1 whitespace-pre-wrap text-sm text-gray-800">{report.admin_notes}</p>
                </div>
              )}

              {report.status !== "resolved" && report.status !== "dismissed" && (
                <div className="mt-4 border-t border-gray-200 pt-4">
                  <label
                    htmlFor={`report-note-${report.id}`}
                    className="mb-2 block text-sm font-semibold text-gray-900"
                  >
                    Admin Notes (Optional)
                  </label>
                  <textarea
                    id={`report-note-${report.id}`}
                    value={notes[report.id] || ""}
                    onChange={(event) =>
                      setNotes((current) => ({
                        ...current,
                        [report.id]: event.target.value,
                      }))
                    }
                    maxLength={2000}
                    rows={3}
                    placeholder="Write your review or action notes..."
                    className="w-full rounded-lg border border-gray-300 bg-white px-3 py-2 text-sm text-black placeholder:text-gray-400 focus:border-green-600 focus:outline-none"
                  />

                  <div className="mt-3 flex flex-wrap gap-2">
                    <button
                      type="button"
                      disabled={busyId === report.id}
                      onClick={() => void updateReport(report.id, "reviewed")}
                      className="rounded-lg bg-blue-700 px-4 py-2.5 text-sm font-semibold text-white hover:bg-blue-800 disabled:opacity-50"
                    >
                      Mark Reviewed
                    </button>
                    <button
                      type="button"
                      disabled={busyId === report.id}
                      onClick={() => void updateReport(report.id, "resolved")}
                      className="rounded-lg bg-green-700 px-4 py-2.5 text-sm font-semibold text-white hover:bg-green-800 disabled:opacity-50"
                    >
                      Resolve
                    </button>
                    <button
                      type="button"
                      disabled={busyId === report.id}
                      onClick={() => void updateReport(report.id, "dismissed")}
                      className="rounded-lg bg-gray-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-gray-700 disabled:opacity-50"
                    >
                      Dismiss
                    </button>
                    {busyId === report.id && (
                      <span className="self-center text-sm text-gray-500">Processing...</span>
                    )}
                  </div>
                </div>
              )}
            </article>
          ))}
        </div>
      )}
    </section>
  );
}