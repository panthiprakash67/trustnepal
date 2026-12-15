"use client";

import { useCallback, useEffect, useState } from "react";
import { supabase } from "../../lib/supabase";

type Branch = {
  id: number; branch_name: string | null; province: string | null; district: string | null;
  municipality: string | null; address: string | null; google_maps_url: string | null;
  latitude: number | null; longitude: number | null; phone: string | null; email: string | null;
  is_active: boolean;
};

type Props = { businessId: number; role: "owner" | "branch_manager" | "review_responder" };

const emptyForm = {
  branch_name: "", province: "", district: "", municipality: "", address: "",
  google_maps_url: "", latitude: "", longitude: "", phone: "", email: "",
};

function coordinates(url: string) {
  const patterns = [
    /!3d(-?\d+(?:\.\d+)?)!4d(-?\d+(?:\.\d+)?)/,
    /@(-?\d+(?:\.\d+)?),\s*(-?\d+(?:\.\d+)?)/,
    /[?&](?:q|query|destination)=(-?\d+(?:\.\d+)?),\s*(-?\d+(?:\.\d+)?)/,
  ];
  for (const pattern of patterns) {
    const match = url.match(pattern);
    if (match) return { latitude: match[1], longitude: match[2] };
  }
  return null;
}

export default function BusinessBranchManager({ businessId, role }: Props) {
  const [branches, setBranches] = useState<Branch[]>([]);
  const [canCreate, setCanCreate] = useState(false);
  const [form, setForm] = useState(emptyForm);
  const [editingId, setEditingId] = useState<number | null>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");

  const load = useCallback(async () => {
    setLoading(true); setError("");
    try {
      const { data: { session } } = await supabase.auth.getSession();
      if (!session?.access_token) throw new Error("Please sign in again.");
      const response = await fetch(`/api/business/branches?business_id=${businessId}`, {
        headers: { Authorization: `Bearer ${session.access_token}` }, cache: "no-store",
      });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error || "Unable to load branches.");
      setBranches(result.branches || []); setCanCreate(Boolean(result.can_create));
    } catch (err) { setError(err instanceof Error ? err.message : "Unable to load branches."); }
    finally { setLoading(false); }
  }, [businessId]);

  useEffect(() => { void load(); }, [load]);

  function edit(branch: Branch) {
    setEditingId(branch.id);
    setForm({
      branch_name: branch.branch_name || "", province: branch.province || "",
      district: branch.district || "", municipality: branch.municipality || "",
      address: branch.address || "", google_maps_url: branch.google_maps_url || "",
      latitude: branch.latitude == null ? "" : String(branch.latitude),
      longitude: branch.longitude == null ? "" : String(branch.longitude),
      phone: branch.phone || "", email: branch.email || "",
    });
    setMessage(""); setError("");
  }

  async function save(event: React.FormEvent) {
    event.preventDefault(); setSaving(true); setError(""); setMessage("");
    try {
      const { data: { session } } = await supabase.auth.getSession();
      if (!session?.access_token) throw new Error("Please sign in again.");
      const response = await fetch("/api/business/branches", {
        method: "POST", headers: { "Content-Type": "application/json", Authorization: `Bearer ${session.access_token}` },
        body: JSON.stringify({ business_id: businessId, id: editingId, ...form,
          latitude: form.latitude === "" ? null : Number(form.latitude),
          longitude: form.longitude === "" ? null : Number(form.longitude) }),
      });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error || "Unable to save branch.");
      setMessage(editingId ? "Branch updated." : "Branch added.");
      setEditingId(null); setForm(emptyForm); await load();
    } catch (err) { setError(err instanceof Error ? err.message : "Unable to save branch."); }
    finally { setSaving(false); }
  }

  async function toggle(branch: Branch) {
    setError(""); setMessage("");
    try {
      const { data: { session } } = await supabase.auth.getSession();
      if (!session?.access_token) throw new Error("Please sign in again.");
      const response = await fetch("/api/business/branches", {
        method: "PATCH", headers: { "Content-Type": "application/json", Authorization: `Bearer ${session.access_token}` },
        body: JSON.stringify({ business_id: businessId, branch_id: branch.id, is_active: !branch.is_active }),
      });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error || "Unable to update branch.");
      setMessage(branch.is_active ? "Branch deactivated." : "Branch activated."); await load();
    } catch (err) { setError(err instanceof Error ? err.message : "Unable to update branch."); }
  }

  if (role === "review_responder") return <section className="mt-8 rounded-xl border bg-white p-6"><h3 className="text-xl font-bold text-gray-900">Branch Management</h3><p className="mt-2 text-sm text-gray-600">Your role does not include branch management.</p></section>;

  return (
    <section className="mt-8 rounded-xl border bg-white p-6 shadow-sm">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div><h3 className="text-xl font-bold text-gray-900">Branch Management</h3><p className="mt-1 text-sm text-gray-600">{role === "owner" ? "Manage all business locations." : "You can edit only your assigned branches."}</p></div>
        <button type="button" onClick={() => void load()} className="rounded-lg border px-4 py-2 text-sm font-semibold text-gray-700">Refresh</button>
      </div>
      {error && <p role="alert" className="mt-4 rounded-lg bg-red-50 p-3 text-sm text-red-700">{error}</p>}
      {message && <p role="status" className="mt-4 rounded-lg bg-green-50 p-3 text-sm text-green-700">{message}</p>}
      {canCreate && (
        <form onSubmit={save} className="mt-6 space-y-4 rounded-xl border border-green-100 bg-green-50/40 p-5">
          <h4 className="font-bold text-gray-900">{editingId ? "Edit Branch" : "Add New Branch"}</h4>
          <div className="grid gap-4 sm:grid-cols-2">
            {([
              ["branch_name","Branch Name *"],["province","Province"],["district","District"],["municipality","Municipality"],["address","Full Address"],["google_maps_url","Google Maps Link"],["phone","Contact Number"],["email","Email"],["latitude","Latitude"],["longitude","Longitude"],
            ] as const).map(([key,label]) => (
              <label key={key} className="block text-sm font-semibold text-gray-700">{label}
                <input type={key === "email" ? "email" : key === "google_maps_url" ? "url" : "text"} required={key === "branch_name"} value={form[key]} onChange={event => {
                  const value = event.target.value;
                  if (key === "google_maps_url") {
                    const coords = coordinates(value);
                    setForm(current => ({ ...current, google_maps_url: value, ...(coords || {}) }));
                  } else setForm(current => ({ ...current, [key]: value }));
                }} className="mt-1 w-full rounded-lg border border-gray-300 bg-white px-3 py-2 font-normal text-gray-900" />
              </label>
            ))}
          </div>
          <div className="flex flex-wrap gap-3">
            <button disabled={saving} className="rounded-lg bg-green-700 px-5 py-2.5 text-sm font-semibold text-white disabled:opacity-50">{saving ? "Saving..." : editingId ? "Update Branch" : "Add Branch"}</button>
            {editingId !== null && <button type="button" onClick={() => { setEditingId(null); setForm(emptyForm); }} className="rounded-lg border px-4 py-2 text-sm">Cancel</button>}
          </div>
        </form>
      )}
      <div className="mt-6 space-y-3">
        <h4 className="font-bold text-gray-900">Saved Branches ({branches.length})</h4>
        {loading ? <p className="text-sm text-gray-500">Loading branches...</p> : branches.length === 0 ? <p className="rounded-lg bg-gray-50 p-4 text-sm text-gray-600">No branches found.</p> : branches.map(branch => (
          <article key={branch.id} className="flex flex-wrap items-start justify-between gap-3 rounded-lg border p-4">
            <div><p className="font-bold text-gray-900">{branch.branch_name || "Business Branch"}</p><p className="mt-1 text-sm text-gray-600">{[branch.municipality,branch.district,branch.province].filter(Boolean).join(", ")}</p><p className="mt-1 text-sm text-gray-600">{branch.address}</p><span className={`mt-2 inline-block rounded-full px-3 py-1 text-xs font-semibold ${branch.is_active ? "bg-green-100 text-green-700" : "bg-gray-100 text-gray-600"}`}>{branch.is_active ? "Active" : "Inactive"}</span></div>
            <div className="flex gap-2"><button type="button" onClick={() => edit(branch)} className="rounded-lg border border-blue-200 px-3 py-2 text-sm font-semibold text-blue-700">Edit</button><button type="button" onClick={() => void toggle(branch)} className="rounded-lg border px-3 py-2 text-sm font-semibold">{branch.is_active ? "Deactivate" : "Activate"}</button></div>
          </article>
        ))}
      </div>
    </section>
  );
}
