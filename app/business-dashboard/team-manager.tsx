"use client";

import { useCallback, useEffect, useState } from "react";
import { supabase } from "../../lib/supabase";

type Member = { id:number; user_id:string; role:"owner"|"branch_manager"|"review_responder"; is_active:boolean; full_name:string; branch_ids:number[] };
type Branch = { id:number; branch_name:string|null; address:string|null };

export default function BusinessTeamManager({ businessId }: { businessId:number }) {
  const [members,setMembers]=useState<Member[]>([]);
  const [branches,setBranches]=useState<Branch[]>([]);
  const [role,setRole]=useState<Member["role"]>("branch_manager");
  const [email,setEmail]=useState("");
  const [branchIds,setBranchIds]=useState<number[]>([]);
  const [inviteUrl,setInviteUrl]=useState("");
  const [busy,setBusy]=useState(false);
  const [error,setError]=useState("");
  const [message,setMessage]=useState("");

  const token=async()=>{const {data:{session}}=await supabase.auth.getSession();if(!session?.access_token)throw new Error("Please sign in again.");return session.access_token;};
  const load=useCallback(async()=>{
    setError("");
    try{
      const access=await token();
      const [teamRes,branchRes]=await Promise.all([
        fetch(`/api/business/team?business_id=${businessId}`,{headers:{Authorization:`Bearer ${access}`},cache:"no-store"}),
        fetch(`/api/business/branches?business_id=${businessId}`,{headers:{Authorization:`Bearer ${access}`},cache:"no-store"})
      ]);
      const team=await teamRes.json(), branchData=await branchRes.json();
      if(!teamRes.ok)throw new Error(team.error||"Unable to load team.");
      if(!branchRes.ok)throw new Error(branchData.error||"Unable to load branches.");
      setMembers(team.members||[]);setBranches((branchData.branches||[]).filter((b:Branch & {is_active:boolean})=>b.is_active));
    }catch(e){setError(e instanceof Error?e.message:"Unable to load team.");}
  },[businessId]);
  useEffect(()=>{void load();},[load]);

  async function invite(event:React.FormEvent){
    event.preventDefault();setBusy(true);setError("");setMessage("");setInviteUrl("");
    try{
      const access=await token();
      const response=await fetch("/api/admin/business-invitations",{method:"POST",headers:{"Content-Type":"application/json",Authorization:`Bearer ${access}`},body:JSON.stringify({business_id:businessId,email,role,branch_ids:role==="owner"?[]:branchIds})});
      const result=await response.json();if(!response.ok)throw new Error(result.error||"Unable to create invitation.");
      setInviteUrl(result.invitation_url);setMessage("Invitation created. Share this secure link with the invited person.");setEmail("");setBranchIds([]);
    }catch(e){setError(e instanceof Error?e.message:"Unable to create invitation.");}finally{setBusy(false);}
  }
  async function update(member:Member,newRole:Member["role"],newBranches:number[]){
    setBusy(true);setError("");setMessage("");
    try{const access=await token();const response=await fetch("/api/business/team",{method:"PATCH",headers:{"Content-Type":"application/json",Authorization:`Bearer ${access}`},body:JSON.stringify({business_id:businessId,membership_id:member.id,role:newRole,branch_ids:newRole==="owner"?[]:newBranches})});const result=await response.json();if(!response.ok)throw new Error(result.error||"Unable to update member.");setMessage(result.message);await load();}
    catch(e){setError(e instanceof Error?e.message:"Unable to update member.");}finally{setBusy(false);}
  }
  async function deactivate(member:Member){
    if(!window.confirm("Deactivate this business team member?"))return;
    setBusy(true);setError("");setMessage("");
    try{const access=await token();const response=await fetch("/api/business/team",{method:"DELETE",headers:{"Content-Type":"application/json",Authorization:`Bearer ${access}`},body:JSON.stringify({business_id:businessId,membership_id:member.id})});const result=await response.json();if(!response.ok)throw new Error(result.error||"Unable to deactivate member.");setMessage(result.message);await load();}
    catch(e){setError(e instanceof Error?e.message:"Unable to deactivate member.");}finally{setBusy(false);}
  }

  return <section className="mt-8 space-y-6">
    <div className="rounded-xl border bg-white p-6 shadow-sm">
      <h3 className="text-xl font-bold text-gray-900">Team Management</h3>
      <p className="mt-1 text-sm text-gray-600">Invite and manage this business's Owners, Branch Managers and Review Responders. These roles do not grant The Trust Nepal platform permissions.</p>
      {error&&<p role="alert" className="mt-4 rounded-lg bg-red-50 p-3 text-sm text-red-700">{error}</p>}
      {message&&<p role="status" className="mt-4 rounded-lg bg-green-50 p-3 text-sm text-green-700">{message}</p>}
      <form onSubmit={invite} className="mt-5 grid gap-4 md:grid-cols-2">
        <label className="text-sm font-semibold text-gray-700">Official email<input required type="email" value={email} onChange={e=>setEmail(e.target.value)} placeholder="team@example.com" className="mt-1 w-full rounded-lg border px-3 py-2 text-gray-900"/></label>
        <label className="text-sm font-semibold text-gray-700">Business role<select value={role} onChange={e=>{setRole(e.target.value as Member["role"]);setBranchIds([]);}} className="mt-1 w-full rounded-lg border bg-white px-3 py-2 text-gray-900"><option value="owner">Business Owner</option><option value="branch_manager">Branch Manager</option><option value="review_responder">Review Responder</option></select></label>
        {role!=="owner"&&<div className="md:col-span-2"><p className="mb-2 text-sm font-semibold text-gray-700">Assign active branches</p>{branches.length===0?<p className="text-sm text-amber-700">No active branches. Add a branch before inviting this role.</p>:<div className="grid gap-2 sm:grid-cols-2">{branches.map(branch=><label key={branch.id} className="flex items-center gap-2 text-sm text-gray-800"><input type="checkbox" checked={branchIds.includes(branch.id)} onChange={e=>setBranchIds(old=>e.target.checked?[...old,branch.id]:old.filter(id=>id!==branch.id))}/>{branch.branch_name||branch.address||`Branch #${branch.id}`}</label>)}</div>}</div>}
        <div className="md:col-span-2"><button disabled={busy} className="rounded-lg bg-green-700 px-5 py-2.5 text-sm font-semibold text-white disabled:opacity-50">{busy?"Please wait...":"Create Invitation"}</button></div>
      </form>
      {inviteUrl&&<div className="mt-4 rounded-lg border border-green-200 bg-green-50 p-4"><p className="text-sm font-semibold text-green-900">Invitation link (expires after 7 days)</p><input readOnly value={inviteUrl} className="mt-2 w-full rounded border bg-white px-3 py-2 text-sm text-gray-900"/><button type="button" onClick={()=>void navigator.clipboard.writeText(inviteUrl)} className="mt-2 rounded-lg border border-green-700 px-4 py-2 text-sm font-semibold text-green-800">Copy Link</button><p className="mt-2 text-xs text-gray-600">Email delivery is not enabled; share the link securely.</p></div>}
    </div>
    <div className="rounded-xl border bg-white p-6 shadow-sm"><div className="flex items-center justify-between"><h4 className="text-lg font-bold text-gray-900">Business Team ({members.filter(m=>m.is_active).length} active)</h4><button type="button" onClick={()=>void load()} className="rounded-lg border px-3 py-2 text-sm">Refresh</button></div>
      <div className="mt-4 space-y-4">{members.map(member=><MemberRow key={member.id} member={member} branches={branches} busy={busy} onSave={update} onDeactivate={deactivate}/>)}</div>
    </div>
  </section>;
}

function MemberRow({member,branches,busy,onSave,onDeactivate}:{member:Member;branches:Branch[];busy:boolean;onSave:(m:Member,r:Member["role"],ids:number[])=>void;onDeactivate:(m:Member)=>void}){
  const [role,setRole]=useState(member.role);const [ids,setIds]=useState(member.branch_ids);
  useEffect(()=>{setRole(member.role);setIds(member.branch_ids);},[member]);
  return <article className="rounded-lg border p-4"><div className="flex flex-wrap items-start justify-between gap-3"><div><p className="font-semibold text-gray-900">{member.full_name}</p><p className="text-xs text-gray-500">{member.user_id}</p><span className={`mt-1 inline-block rounded-full px-2 py-1 text-xs ${member.is_active?"bg-green-100 text-green-800":"bg-gray-100 text-gray-600"}`}>{member.is_active?"Active":"Inactive"}</span></div>{member.is_active&&<button type="button" disabled={busy} onClick={()=>onDeactivate(member)} className="text-sm font-semibold text-red-700">Deactivate</button>}</div>
    {member.is_active&&<div className="mt-3 grid gap-3 sm:grid-cols-2"><label className="text-sm font-semibold text-gray-700">Role<select value={role} onChange={e=>setRole(e.target.value as Member["role"])} className="mt-1 w-full rounded border bg-white px-3 py-2 text-gray-900"><option value="owner">Business Owner</option><option value="branch_manager">Branch Manager</option><option value="review_responder">Review Responder</option></select></label>
    {role!=="owner"&&<div><p className="mb-2 text-sm font-semibold text-gray-700">Branch access</p><div className="space-y-1">{branches.map(b=><label key={b.id} className="flex gap-2 text-sm text-gray-800"><input type="checkbox" checked={ids.includes(b.id)} onChange={e=>setIds(old=>e.target.checked?[...old,b.id]:old.filter(id=>id!==b.id))}/>{b.branch_name||b.address||`Branch #${b.id}`}</label>)}</div></div>}
    <div className="sm:col-span-2"><button type="button" disabled={busy} onClick={()=>onSave(member,role,role==="owner"?[]:ids)} className="rounded-lg border border-blue-300 px-4 py-2 text-sm font-semibold text-blue-700 disabled:opacity-50">Save Changes</button></div></div>}
  </article>;
}
