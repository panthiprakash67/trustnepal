"use client";

import { useEffect, useState } from "react";
import { supabase } from "../../lib/supabase";

type Review = { id:number; branch_id:number|null; rating:number; created_at:string|null };
type Branch = { id:number; branch_name:string|null };

export default function BusinessAnalytics({businessId}:{businessId:number}){
  const [reviews,setReviews]=useState<Review[]>([]);const [branches,setBranches]=useState<Branch[]>([]);
  const [loading,setLoading]=useState(true);const [error,setError]=useState("");const [period,setPeriod]=useState("all");
  useEffect(()=>{let active=true;(async()=>{setLoading(true);setError("");try{
    const {data:{session}}=await supabase.auth.getSession();if(!session?.access_token)throw new Error("Please sign in again.");
    const response=await fetch(`/api/business/analytics?business_id=${businessId}`,{headers:{Authorization:`Bearer ${session.access_token}`},cache:"no-store"});
    const result=await response.json();if(!response.ok)throw new Error(result.error||"Unable to load analytics.");
    if(active){setReviews(result.reviews||[]);setBranches(result.branches||[]);}
  }catch(e){if(active)setError(e instanceof Error?e.message:"Unable to load analytics.");}finally{if(active)setLoading(false);}})();return()=>{active=false;};},[businessId]);
  const now=new Date();const filtered=reviews.filter(r=>{if(period==="all"||!r.created_at)return true;const d=new Date(r.created_at);const days=period==="7d"?7:period==="30d"?30:period==="90d"?90:365;return d>=new Date(now.getTime()-days*86400000);});
  const average=filtered.length?filtered.reduce((sum,r)=>sum+r.rating,0)/filtered.length:0;
  const dist=[5,4,3,2,1].map(star=>({star,count:filtered.filter(r=>Math.round(r.rating)===star).length}));
  const branchStats=branches.map(b=>{const rows=filtered.filter(r=>r.branch_id===b.id);return {name:b.branch_name||`Branch #${b.id}`,count:rows.length,average:rows.length?rows.reduce((s,r)=>s+r.rating,0)/rows.length:0};}).sort((a,b)=>b.count-a.count);
  if(loading)return <section className="mt-8 rounded-xl border bg-white p-6">Loading business analytics...</section>;
  return <section className="mt-8 rounded-xl border bg-white p-6 shadow-sm"><div className="flex flex-wrap items-center justify-between gap-3"><div><h3 className="text-xl font-bold text-gray-900">Business Analytics</h3><p className="mt-1 text-sm text-gray-600">Approved reviews only. Your role's branch access is applied automatically.</p></div><select value={period} onChange={e=>setPeriod(e.target.value)} className="rounded-lg border bg-white px-3 py-2 text-sm text-gray-900"><option value="all">All Time</option><option value="7d">Last 7 Days</option><option value="30d">Last 30 Days</option><option value="90d">Last 90 Days</option><option value="365d">Last 12 Months</option></select></div>
    {error?<p role="alert" className="mt-4 rounded-lg bg-red-50 p-3 text-sm text-red-700">{error}</p>:<>
    <div className="mt-6 grid gap-4 sm:grid-cols-3"><div className="rounded-lg bg-green-50 p-4"><p className="text-sm text-green-800">Approved Reviews</p><p className="mt-1 text-2xl font-bold text-green-950">{filtered.length}</p></div><div className="rounded-lg bg-blue-50 p-4"><p className="text-sm text-blue-800">Average Rating</p><p className="mt-1 text-2xl font-bold text-blue-950">{filtered.length?average.toFixed(2):"—"} / 5</p></div><div className="rounded-lg bg-amber-50 p-4"><p className="text-sm text-amber-800">Branches in Your Access</p><p className="mt-1 text-2xl font-bold text-amber-950">{branches.length}</p></div></div>
    <div className="mt-6 grid gap-6 lg:grid-cols-2"><div><h4 className="font-bold text-gray-900">Rating Distribution</h4><div className="mt-3 space-y-3">{dist.map(x=><div key={x.star} className="flex items-center gap-3 text-sm"><span className="w-12 text-gray-700">{x.star} star</span><div className="h-3 flex-1 overflow-hidden rounded-full bg-gray-100"><div className="h-full rounded-full bg-amber-400" style={{width:`${filtered.length?x.count/filtered.length*100:0}%`}}/></div><span className="w-8 text-right text-gray-600">{x.count}</span></div>)}</div></div>
    <div><h4 className="font-bold text-gray-900">Branch Performance</h4>{branchStats.length===0?<p className="mt-3 text-sm text-gray-500">No active branches in your access.</p>:<div className="mt-3 space-y-2">{branchStats.map(b=><div key={b.name} className="flex items-center justify-between gap-3 rounded-lg border p-3"><span className="text-sm font-medium text-gray-800">{b.name}</span><span className="text-right text-sm text-gray-600">{b.count} reviews · {b.count?b.average.toFixed(2):"—"} ★</span></div>)}</div>}</div></div>
    </>}
  </section>;
}
