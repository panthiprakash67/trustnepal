"use client";

import { useCallback, useEffect, useState } from "react";
import type { FormEvent } from "react";
import { supabase } from "../../lib/supabase";
import BusinessReportsPanel from "./business-reports-panel";

type RequestType = "claim" | "registration";
type PanelTab = "claims" | "registrations" | "verified" | "reports" | "invitation";


type InvitationRole = "owner" | "branch_manager" | "review_responder";

type InvitationBusiness = {
  id: number;
  name: string;
};

type InvitationBranch = {
  id: number;
  branch_name: string | null;
  address: string | null;
};

type BusinessRequestsPanelProps = {
  isSuperAdmin: boolean;
  businesses: InvitationBusiness[];
  inviteBusinessId: string;
  setInviteBusinessId: (value: string) => void;
  inviteEmail: string;
  setInviteEmail: (value: string) => void;
  inviteRole: InvitationRole;
  setInviteRole: (value: InvitationRole) => void;
  invitationBranches: InvitationBranch[];
  selectedInvitationBranches: number[];
  setSelectedInvitationBranches: (value: number[]) => void;
  invitationLoading: boolean;
  invitationUrl: string;
  loadInvitationBranches: (businessId: number) => Promise<void>;
  createBusinessInvitation: (event: FormEvent<HTMLFormElement>) => Promise<void>;
  invitationMessage: string;
  invitationError: string;
  copyInvitationLink: () => void;
};
type BusinessRequest = {
  id: number;
  status: string;
  created_at: string;
  proof_file_path: string;
  proof_signed_url: string | null;
  admin_notes: string | null;

  business_id?: number;
  user_id?: string;
  claimant_name?: string;
  claimant_email?: string;
  claimant_phone?: string | null;
  claimant_role?: string | null;
  message?: string | null;

  business_name?: string;
  category_id?: number;
  category_name?: string;
  description?: string | null;
  location?: string | null;
  website?: string | null;
  business_email?: string | null;
  business_phone?: string | null;
  google_maps_url?: string | null;
  contact_name?: string;
  contact_email?: string;
  contact_phone?: string | null;
  is_multi_branch?: boolean;

  business?: {
    id: number;
    name: string;
    slug: string;
  } | null;
};

type VerifiedBusiness = {
  id: number;
  name: string;
  slug: string;
  location: string | null;
  is_verified: boolean;
  verified_at: string | null;
};

type ApiData = {
  success: boolean;
  claims: BusinessRequest[];
  registrations: BusinessRequest[];
  verified_businesses: VerifiedBusiness[];
};

function formatDate(value: string | null) {
  if (!value) return "Not available";

  const date = new Date(value);

  if (Number.isNaN(date.getTime())) return "Not available";

  return date.toLocaleString();
}

function Detail({
  label,
  value,
}: {
  label: string;
  value: string | null | undefined;
}) {
  if (!value) return null;

  return (
    <div className="min-w-0">
      <p className="text-xs font-semibold uppercase tracking-wide text-gray-500">
        {label}
      </p>
      <p className="mt-1 break-words text-sm text-gray-900">{value}</p>
    </div>
  );
}

function StatusBadge({ status }: { status: string }) {
  const styles =
    status === "approved"
      ? "bg-green-100 text-green-800"
      : status === "rejected"
        ? "bg-red-100 text-red-800"
        : "bg-yellow-100 text-yellow-800";

  return (
    <span
      className={`inline-flex rounded-full px-3 py-1 text-xs font-bold capitalize ${styles}`}
    >
      {status}
    </span>
  );
}

function RequestCard({
  request,
  type,
  note,
  setNote,
  busy,
  onReview,
}: {
  request: BusinessRequest;
  type: RequestType;
  note: string;
  setNote: (value: string) => void;
  busy: boolean;
  onReview: (decision: "approved" | "rejected") => void;
}) {
  const isClaim = type === "claim";

  return (
    <article className="rounded-xl border border-gray-200 bg-white p-5 shadow-sm">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <p className="text-xs font-semibold uppercase tracking-wide text-gray-500">
            {isClaim ? "Business Claim Request" : "New Business Registration"}
            {" "}#{request.id}
          </p>

          <h3 className="mt-2 text-lg font-bold text-gray-900">
            {isClaim
              ? request.business?.name || `Business #${request.business_id}`
              : request.business_name || "Unnamed Business"}
          </h3>

          <p className="mt-1 text-xs text-gray-500">
            Submitted: {formatDate(request.created_at)}
          </p>
        </div>

        <StatusBadge status={request.status} />
      </div>

      <div className="mt-5 grid gap-4 rounded-lg bg-gray-50 p-4 sm:grid-cols-2">
        {isClaim ? (
          <>
            <Detail label="Claimant Name" value={request.claimant_name} />
            <Detail label="Claimant Email" value={request.claimant_email} />
            <Detail label="Claimant Phone" value={request.claimant_phone} />
            <Detail label="Claimant Role" value={request.claimant_role} />
            <Detail label="Business ID" value={String(request.business_id || "")} />
            <Detail label="User ID" value={request.user_id} />
          </>
        ) : (
          <>
            <Detail label="Business Name" value={request.business_name} />
            <Detail label="Category" value={request.category_name} />
            <Detail label="Contact Person" value={request.contact_name} />
            <Detail label="Contact Email" value={request.contact_email} />
            <Detail label="Contact Phone" value={request.contact_phone} />
            <Detail label="Location" value={request.location} />
            <Detail label="Business Email" value={request.business_email} />
            <Detail label="Business Phone" value={request.business_phone} />
            <Detail label="Website" value={request.website} />
            <Detail
              label="Multiple Branches"
              value={
                request.is_multi_branch === undefined
                  ? null
                  : request.is_multi_branch
                    ? "Yes"
                    : "No"
              }
            />
            <Detail label="Google Maps" value={request.google_maps_url} />
            <Detail label="User ID" value={request.user_id} />
          </>
        )}
      </div>

      {isClaim && (
        <div className="mt-4 space-y-3">
          <Detail label="Claimant Message" value={request.message} />
          <Detail label="Business Slug" value={request.business?.slug} />
        </div>
      )}

      {!isClaim && request.description && (
        <div className="mt-4">
          <Detail label="Business Description" value={request.description} />
        </div>
      )}

      <div className="mt-5 border-t border-gray-200 pt-4">
        <p className="text-sm font-semibold text-gray-900">
          Verification Document
        </p>

        {request.proof_signed_url ? (
          <a
            href={request.proof_signed_url}
            target="_blank"
            rel="noopener noreferrer"
            className="mt-2 inline-flex items-center rounded-lg border border-green-300 px-4 py-2 text-sm font-semibold text-green-800 hover:bg-green-50"
          >
            View Proof Document ↗
          </a>
        ) : (
          <p className="mt-2 text-sm text-red-600">
            Proof document is not currently available. Check the uploaded file.
          </p>
        )}
      </div>

      {request.admin_notes && (
        <div className="mt-4 rounded-lg bg-gray-50 p-3">
          <p className="text-xs font-semibold uppercase text-gray-500">
            Previous Admin Notes
          </p>
          <p className="mt-1 whitespace-pre-wrap text-sm text-gray-800">
            {request.admin_notes}
          </p>
        </div>
      )}

      {request.status === "pending" && (
        <div className="mt-5 border-t border-gray-200 pt-4">
          <label className="mb-2 block text-sm font-semibold text-gray-900">
            Admin Notes (Optional)
          </label>

          <textarea
            value={note}
            onChange={(event) => setNote(event.target.value)}
            maxLength={2000}
            rows={3}
            placeholder="Write a note about this decision..."
            className="w-full rounded-lg border border-gray-300 bg-white px-3 py-2 text-sm text-black placeholder:text-gray-400 focus:border-green-600 focus:outline-none"
          />

          <div className="mt-3 flex flex-wrap gap-3">
            <button
              type="button"
              disabled={busy}
              onClick={() => onReview("approved")}
              className="rounded-lg bg-green-700 px-5 py-2.5 text-sm font-semibold text-white hover:bg-green-800 disabled:cursor-not-allowed disabled:opacity-50"
            >
              {busy ? "Processing..." : "Approve Request"}
            </button>

            <button
              type="button"
              disabled={busy}
              onClick={() => onReview("rejected")}
              className="rounded-lg bg-red-600 px-5 py-2.5 text-sm font-semibold text-white hover:bg-red-700 disabled:cursor-not-allowed disabled:opacity-50"
            >
              {busy ? "Processing..." : "Reject Request"}
            </button>
          </div>
        </div>
      )}
    </article>
  );
}

export default function BusinessRequestsPanel({
  isSuperAdmin,
  businesses,
  inviteBusinessId,
  setInviteBusinessId,
  inviteEmail,
  setInviteEmail,
  inviteRole,
  setInviteRole,
  invitationBranches,
  selectedInvitationBranches,
  setSelectedInvitationBranches,
  invitationLoading,
  invitationUrl,
  loadInvitationBranches,
  createBusinessInvitation,
  invitationMessage,
  invitationError,
  copyInvitationLink,
}: BusinessRequestsPanelProps) {
  const [activeTab, setActiveTab] = useState<PanelTab>("claims");
  const [claims, setClaims] = useState<BusinessRequest[]>([]);
  const [registrations, setRegistrations] = useState<BusinessRequest[]>([]);
  const [verifiedBusinesses, setVerifiedBusinesses] = useState<VerifiedBusiness[]>([]);
  const [notes, setNotes] = useState<Record<string, string>>({});
  const [busyRequest, setBusyRequest] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");

  const loadData = useCallback(async (showLoader = true) => {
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

      const response = await fetch("/api/admin/business-requests/review", {
        method: "GET",
        headers: {
          Authorization: `Bearer ${session.access_token}`,
        },
        cache: "no-store",
      });

      const result = await response.json();

      if (!response.ok) {
        throw new Error(result.error || "Unable to load business requests.");
      }

      const data = result as ApiData;

      setClaims(data.claims || []);
      setRegistrations(data.registrations || []);
      setVerifiedBusinesses(data.verified_businesses || []);
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Unable to load Business Management data."
      );
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  async function reviewRequest(
    type: RequestType,
    requestId: number,
    decision: "approved" | "rejected"
  ) {
    const key = `${type}-${requestId}`;

    const confirmation =
      decision === "approved"
        ? "Are you sure you want to approve this request?"
        : "Are you sure you want to reject this request?";

    if (!window.confirm(confirmation)) return;

    setBusyRequest(key);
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

      const response = await fetch("/api/admin/business-requests/review", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${session.access_token}`,
        },
        body: JSON.stringify({
          request_type: type,
          request_id: requestId,
          decision,
          admin_notes: notes[key] || "",
        }),
      });

      const result = await response.json();

      if (!response.ok) {
        throw new Error(result.error || "Unable to process this request.");
      }

      setMessage(result.message || "Request processed successfully.");

      setNotes((current) => {
        const updated = { ...current };
        delete updated[key];
        return updated;
      });

      await loadData(false);
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Unable to process this request."
      );
    } finally {
      setBusyRequest(null);
    }
  }

  const pendingClaims = claims.filter((item) => item.status === "pending").length;
  const pendingRegistrations = registrations.filter(
    (item) => item.status === "pending"
  ).length;

  const tabs: { id: PanelTab; label: string; count?: number }[] = [
    { id: "claims", label: "Business Claim Requests", count: pendingClaims },
    {
      id: "registrations",
      label: "Business Registration Requests",
      count: pendingRegistrations,
    },
    { id: "verified", label: "Verified Businesses" },
    { id: "reports", label: "Business Reports" },
    ...(isSuperAdmin
      ? [{ id: "invitation" as const, label: "Create Business Account Invitation" }]
      : []),
  ];

  return (
    <section className="mt-6 space-y-5">
      <div className="rounded-xl border border-gray-200 bg-white p-5 shadow-sm">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-xl font-bold text-gray-900">
              Business Management
            </h2>
            <p className="mt-1 text-sm text-gray-600">
              Review business claims, registration requests and verified businesses.
            </p>
          </div>

          <button
            type="button"
            disabled={refreshing || loading}
            onClick={() => {
              setRefreshing(true);
              void loadData(false);
            }}
            className="rounded-lg border border-gray-300 px-4 py-2 text-sm font-semibold text-gray-700 hover:bg-gray-50 disabled:opacity-50"
          >
            {refreshing ? "Refreshing..." : "Refresh"}
          </button>
        </div>

        <div className="mt-5 grid gap-3 sm:grid-cols-3">
          <div className="rounded-lg bg-yellow-50 p-4">
            <p className="text-sm font-medium text-yellow-800">
              Pending Claims
            </p>
            <p className="mt-1 text-2xl font-bold text-yellow-900">
              {pendingClaims}
            </p>
          </div>

          <div className="rounded-lg bg-blue-50 p-4">
            <p className="text-sm font-medium text-blue-800">
              Pending Registrations
            </p>
            <p className="mt-1 text-2xl font-bold text-blue-900">
              {pendingRegistrations}
            </p>
          </div>

          <div className="rounded-lg bg-green-50 p-4">
            <p className="text-sm font-medium text-green-800">
              Verified Businesses
            </p>
            <p className="mt-1 text-2xl font-bold text-green-900">
              {verifiedBusinesses.length}
            </p>
          </div>
        </div>
      </div>

      <div className="rounded-xl border border-gray-200 bg-white p-3 shadow-sm">
        <div className="flex flex-wrap gap-2">
          {tabs.map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setActiveTab(tab.id)}
              className={`rounded-lg px-4 py-3 text-sm font-semibold transition ${
                activeTab === tab.id
                  ? "bg-green-700 text-white"
                  : "bg-gray-100 text-gray-700 hover:bg-gray-200"
              }`}
            >
              {tab.label}
              {tab.count !== undefined && (
                <span
                  className={`ml-2 rounded-full px-2 py-0.5 text-xs ${
                    activeTab === tab.id
                      ? "bg-white/20 text-white"
                      : "bg-white text-gray-700"
                  }`}
                >
                  {tab.count}
                </span>
              )}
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
          Loading Business Management data...
        </div>
      ) : (
        <>
          {activeTab === "claims" && (
            <div className="space-y-4">
              {claims.map((request) => {
                const key = `claim-${request.id}`;

                return (
                  <RequestCard
                    key={key}
                    request={request}
                    type="claim"
                    note={notes[key] || ""}
                    setNote={(value) =>
                      setNotes((current) => ({ ...current, [key]: value }))
                    }
                    busy={busyRequest === key}
                    onReview={(decision) =>
                      void reviewRequest("claim", request.id, decision)
                    }
                  />
                );
              })}

              {claims.length === 0 && (
                <p className="rounded-xl border border-gray-200 bg-white p-8 text-center text-sm text-gray-500">
                  No business claim requests found.
                </p>
              )}
            </div>
          )}

          {activeTab === "registrations" && (
            <div className="space-y-4">
              {registrations.map((request) => {
                const key = `registration-${request.id}`;

                return (
                  <RequestCard
                    key={key}
                    request={request}
                    type="registration"
                    note={notes[key] || ""}
                    setNote={(value) =>
                      setNotes((current) => ({ ...current, [key]: value }))
                    }
                    busy={busyRequest === key}
                    onReview={(decision) =>
                      void reviewRequest("registration", request.id, decision)
                    }
                  />
                );
              })}

              {registrations.length === 0 && (
                <p className="rounded-xl border border-gray-200 bg-white p-8 text-center text-sm text-gray-500">
                  No business registration requests found.
                </p>
              )}
            </div>
          )}

          {activeTab === "verified" && (
            <div className="overflow-hidden rounded-xl border border-gray-200 bg-white">
              {verifiedBusinesses.length === 0 ? (
                <p className="p-8 text-center text-sm text-gray-500">
                  No verified businesses found.
                </p>
              ) : (
                <div className="divide-y divide-gray-200">
                  {verifiedBusinesses.map((business) => (
                    <div
                      key={business.id}
                      className="flex flex-col justify-between gap-3 p-5 sm:flex-row sm:items-center"
                    >
                      <div className="min-w-0">
                        <h3 className="font-bold text-gray-900">
                          {business.name}
                        </h3>
                        <p className="mt-1 text-sm text-gray-600">
                          {business.location || "Location not provided"}
                        </p>
                        <p className="mt-1 break-all text-xs text-gray-500">
                          Slug: {business.slug}
                        </p>
                        <p className="mt-1 text-xs text-gray-500">
                          Verified: {formatDate(business.verified_at)}
                        </p>
                      </div>

                      <div className="flex flex-wrap items-center gap-3">
                        <span className="rounded-full bg-green-100 px-3 py-1 text-xs font-bold text-green-800">
                          ✓ Verified
                        </span>

                        <a
                          href={`/business/${business.slug}`}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="rounded-lg border border-gray-300 px-4 py-2 text-sm font-semibold text-gray-700 hover:bg-gray-50"
                        >
                          View Business
                        </a>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          {activeTab === "reports" && (
            <BusinessReportsPanel />
          )}
          {activeTab === "invitation" && isSuperAdmin && (
            <section className="rounded-xl border border-gray-200 bg-white p-6 shadow-sm">
              <h2 className="text-xl font-bold text-gray-900">
                Create Business Account Invitation
              </h2>

              <p className="mt-2 text-sm text-gray-600">
                Create a secure invitation link for a business representative.
                The invitation expires after 7 days.
              </p>

              {invitationMessage && (
                <div className="mt-4 rounded-lg border border-green-200 bg-green-50 p-4 text-sm text-green-800">
                  {invitationMessage}
                </div>
              )}

              {invitationError && (
                <div className="mt-4 rounded-lg border border-red-200 bg-red-50 p-4 text-sm text-red-800">
                  {invitationError}
                </div>
              )}

              <form
                onSubmit={createBusinessInvitation}
                className="mt-6 max-w-2xl space-y-5"
              >
                <div>
                  <label className="mb-2 block text-sm font-semibold text-black">
                    Select Business
                  </label>

                  <select
                    value={inviteBusinessId}
                    onChange={(event) => {
                      const value = event.target.value;
                      setInviteBusinessId(value);
                      void loadInvitationBranches(Number(value));
                    }}
                    required
                    className="w-full rounded-lg border border-gray-300 bg-white px-4 py-3 text-sm text-black"
                  >
                    <option value="">Choose a business</option>
                    {businesses.map((business) => (
                      <option key={business.id} value={business.id}>
                        {business.name}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="mb-2 block text-sm font-semibold text-black">
                    Official Email Address
                  </label>

                  <input
                    type="email"
                    value={inviteEmail}
                    onChange={(event) => setInviteEmail(event.target.value)}
                    placeholder="company@example.com"
                    required
                    className="w-full rounded-lg border border-gray-300 bg-white px-4 py-3 text-sm text-black"
                  />
                </div>

                <div>
                  <label className="mb-2 block text-sm font-semibold text-black">
                    Business Role
                  </label>

                  <select
                    value={inviteRole}
                    onChange={(event) => {
                      const value = event.target.value as InvitationRole;
                      setInviteRole(value);

                      if (value === "owner") {
                        setSelectedInvitationBranches([]);
                      }
                    }}
                    className="w-full rounded-lg border border-gray-300 bg-white px-4 py-3 text-sm text-black"
                  >
                    <option value="owner">Business Owner</option>
                    <option value="branch_manager">Branch Manager</option>
                    <option value="review_responder">Review Responder</option>
                  </select>
                </div>

                {inviteRole !== "owner" && (
                  <div>
                    <label className="mb-3 block text-sm font-semibold text-black">
                      Assign Active Branches
                    </label>

                    {!inviteBusinessId ? (
                      <p className="text-sm text-gray-500">
                        Select a business first.
                      </p>
                    ) : invitationBranches.length === 0 ? (
                      <p className="rounded-lg bg-yellow-50 p-3 text-sm text-yellow-800">
                        No active branches found for this business.
                      </p>
                    ) : (
                      <div className="space-y-3 rounded-lg border border-gray-200 p-4">
                        {invitationBranches.map((branch) => (
                          <label
                            key={branch.id}
                            className="flex cursor-pointer items-center gap-3 text-sm font-medium text-black"
                          >
                            <input
                              type="checkbox"
                              checked={selectedInvitationBranches.includes(branch.id)}
                              onChange={(event) => {
                                setSelectedInvitationBranches(
                                  event.target.checked
                                    ? [...selectedInvitationBranches, branch.id]
                                    : selectedInvitationBranches.filter(
                                        (id) => id !== branch.id
                                      )
                                );
                              }}
                              className="h-4 w-4 rounded border-gray-300"
                            />

                            <span>
                              {branch.branch_name ||
                                branch.address ||
                                `Branch #${branch.id}`}
                            </span>
                          </label>
                        ))}
                      </div>
                    )}
                  </div>
                )}

                <button
                  type="submit"
                  disabled={invitationLoading}
                  className="rounded-lg bg-green-700 px-6 py-3 text-sm font-semibold text-white hover:bg-green-800 disabled:opacity-50"
                >
                  {invitationLoading
                    ? "Creating Invitation..."
                    : "Create Invitation"}
                </button>
              </form>

              {invitationUrl && (
                <div className="mt-6 rounded-lg border border-green-200 bg-green-50 p-4">
                  <p className="mb-2 text-sm font-semibold text-green-800">
                    Invitation Link Created
                  </p>

                  <input
                    type="text"
                    readOnly
                    value={invitationUrl}
                    className="w-full rounded-lg border border-green-200 bg-white px-3 py-2 text-sm text-black"
                  />

                  <button
                    type="button"
                    onClick={copyInvitationLink}
                    className="mt-3 rounded-lg bg-green-700 px-5 py-2 text-sm font-semibold text-white hover:bg-green-800"
                  >
                    Copy Invitation Link
                  </button>

                  <p className="mt-2 text-xs text-gray-600">
                    Email sending is not enabled yet. Share this link securely with the invited person.
                  </p>
                </div>
              )}
            </section>
          )}
        </>
      )}
    </section>
  );
}
