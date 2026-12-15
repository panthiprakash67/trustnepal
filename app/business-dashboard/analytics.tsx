"use client";

import { useEffect, useMemo, useState } from "react";
import { supabase } from "../../lib/supabase";

type Review = { id: number; branch_id: number | null; rating: number; created_at: string | null };
type Branch = { id: number; branch_name: string | null };

function dateKey(date: Date) {
  return `${date.getFullYear()}-${String(date.getMonth()+1).padStart(2,"0")}-${String(date.getDate()).padStart(2,"0")}`;
}

export default function BusinessAnalytics({ businessId }: { businessId: number }) {
  const [reviews, setReviews] = useState<Review[]>([]);
  const [branches, setBranches] = useState<Branch[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [period, setPeriod] = useState("all");
  const [customStart, setCustomStart] = useState("");
  const [customEnd, setCustomEnd] = useState("");

  useEffect(() => {
    let active = true;
    (async () => {
      setLoading(true); setError("");
      try {
        const { data: { session } } = await supabase.auth.getSession();
        if (!session?.access_token) throw new Error("Please sign in again.");
        const response = await fetch(`/api/business/analytics?business_id=${businessId}`, {
          headers: { Authorization: `Bearer ${session.access_token}` }, cache: "no-store",
        });
        const result = await response.json();
        if (!response.ok) throw new Error(result.error || "Unable to load analytics.");
        if (active) { setReviews(result.reviews || []); setBranches(result.branches || []); }
      } catch (err) {
        if (active) setError(err instanceof Error ? err.message : "Unable to load analytics.");
      } finally { if (active) setLoading(false); }
    })();
    return () => { active = false; };
  }, [businessId]);

  const filtered = useMemo(() => {
    const today = new Date();
    let start: Date | null = null;
    let end: Date | null = null;
    if (period === "today") start = new Date(today.getFullYear(), today.getMonth(), today.getDate());
    if (["7d", "30d"].includes(period)) {
      start = new Date(today); start.setDate(start.getDate() - (period === "7d" ? 6 : 29)); start.setHours(0,0,0,0);
    }
    if (period === "month") start = new Date(today.getFullYear(), today.getMonth(), 1);
    if (period === "custom") {
      if (customStart) start = new Date(`${customStart}T00:00:00`);
      if (customEnd) { end = new Date(`${customEnd}T23:59:59.999`); }
    }
    return reviews.filter(review => {
      if (!review.created_at) return period === "all";
      const date = new Date(review.created_at);
      return (!start || date >= start) && (!end || date <= end);
    });
  }, [reviews, period, customStart, customEnd]);

  const average = filtered.length ? filtered.reduce((sum, review) => sum + review.rating, 0) / filtered.length : 0;
  const distribution = Array.from({ length: 10 }, (_, index) => {
    const rating = 5 - index * 0.5;
    return { rating, count: filtered.filter(review => Math.round(review.rating * 2) / 2 === rating).length };
  });
  const branchStats = branches.map(branch => {
    const rows = filtered.filter(review => review.branch_id === branch.id);
    return { id: branch.id, name: branch.branch_name || `Branch #${branch.id}`, count: rows.length,
      average: rows.length ? rows.reduce((sum, review) => sum + review.rating, 0) / rows.length : 0 };
  }).sort((a,b) => b.count-a.count);
  const trend = Array.from({ length: 6 }, (_, index) => {
    const month = new Date(); month.setDate(1); month.setMonth(month.getMonth() - (5-index));
    const key = `${month.getFullYear()}-${String(month.getMonth()+1).padStart(2,"0")}`;
    const rows = reviews.filter(review => review.created_at?.slice(0,7) === key);
    return { label: month.toLocaleDateString("en", { month: "short", year: "2-digit" }), count: rows.length };
  });
  const maxTrend = Math.max(1, ...trend.map(item => item.count));

  if (loading) return <section className="mt-8 rounded-xl border bg-white p-6">Loading business analytics...</section>;

  return (
    <section className="mt-8 rounded-xl border bg-white p-6 shadow-sm">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div><h3 className="text-xl font-bold text-gray-900">Business Analytics</h3>
          <p className="mt-1 text-sm text-gray-600">Approved reviews only. Your role's branch access is applied automatically.</p></div>
        <select value={period} onChange={event => setPeriod(event.target.value)} className="rounded-lg border bg-white px-3 py-2 text-sm text-gray-900">
          <option value="all">All Time</option><option value="today">Today (Nepal local date)</option>
          <option value="7d">Last 7 Days</option><option value="30d">Last 30 Days</option><option value="month">This Month</option><option value="custom">Custom Date Range</option>
        </select>
      </div>
      {period === "custom" && <div className="mt-4 flex flex-wrap items-end gap-3">
        <label className="text-sm font-medium text-gray-700">From<input type="date" value={customStart} max={customEnd || undefined} onChange={event => setCustomStart(event.target.value)} className="mt-1 block rounded-lg border bg-white px-3 py-2 text-gray-900" /></label>
        <label className="text-sm font-medium text-gray-700">To<input type="date" value={customEnd} min={customStart || undefined} onChange={event => setCustomEnd(event.target.value)} className="mt-1 block rounded-lg border bg-white px-3 py-2 text-gray-900" /></label>
        <button type="button" onClick={() => { setCustomStart(""); setCustomEnd(""); }} className="rounded-lg border px-3 py-2 text-sm">Clear dates</button>
      </div>}
      {error ? <p role="alert" className="mt-4 rounded-lg bg-red-50 p-3 text-sm text-red-700">{error}</p> : <>
        <div className="mt-6 grid gap-4 sm:grid-cols-3">
          <div className="rounded-lg bg-green-50 p-4"><p className="text-sm text-green-800">Approved Reviews</p><p className="mt-1 text-2xl font-bold text-green-950">{filtered.length}</p></div>
          <div className="rounded-lg bg-blue-50 p-4"><p className="text-sm text-blue-800">Average Rating</p><p className="mt-1 text-2xl font-bold text-blue-950">{filtered.length ? average.toFixed(2) : "—"} / 5</p></div>
          <div className="rounded-lg bg-amber-50 p-4"><p className="text-sm text-amber-800">Branches in Your Access</p><p className="mt-1 text-2xl font-bold text-amber-950">{branches.length}</p></div>
        </div>
        <div className="mt-7 grid gap-7 lg:grid-cols-2">
          <div><h4 className="font-bold text-gray-900">Rating Distribution</h4><div className="mt-3 space-y-2">
            {distribution.map(item => <div key={item.rating} className="flex items-center gap-3 text-sm">
              <span className="w-12 text-gray-700">{item.rating.toFixed(1)} ★</span><div className="h-3 flex-1 overflow-hidden rounded-full bg-gray-100"><div className="h-full rounded-full bg-amber-400" style={{ width: `${filtered.length ? item.count / filtered.length * 100 : 0}%` }} /></div><span className="w-8 text-right text-gray-600">{item.count}</span>
            </div>)}
          </div></div>
          <div><h4 className="font-bold text-gray-900">Monthly Review Trend</h4><div className="mt-3 flex h-40 items-end gap-2 border-b border-gray-200 pb-1">
            {trend.map(item => <div key={item.label} className="flex h-full min-w-0 flex-1 flex-col items-center justify-end gap-1"><span className="text-xs text-gray-600">{item.count}</span><div title={`${item.label}: ${item.count} reviews`} className="w-full max-w-12 rounded-t bg-emerald-600" style={{ height: `${item.count ? Math.max(5,item.count/maxTrend*75) : 0}%` }} /><span className="text-[10px] text-gray-500">{item.label}</span></div>)}
          </div><p className="mt-2 text-xs text-gray-500">Last six calendar months · all available approved reviews</p></div>
        </div>
        <div className="mt-7"><h4 className="font-bold text-gray-900">Branch Performance</h4>
          {branchStats.length === 0 ? <p className="mt-3 text-sm text-gray-500">No branches in your access.</p> : <div className="mt-3 grid gap-3 sm:grid-cols-2">
            {branchStats.map(branch => <div key={branch.id} className="rounded-lg border p-4"><p className="font-semibold text-gray-900">{branch.name}</p><p className="mt-2 text-sm text-gray-600">{branch.count} approved reviews · {branch.count ? branch.average.toFixed(2) : "—"} average rating</p></div>)}
          </div>}
        </div>
      </>}
    </section>
  );
}
