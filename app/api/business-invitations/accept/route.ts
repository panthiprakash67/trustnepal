import { NextRequest, NextResponse } from "next/server";
import { createHash } from "crypto";
import { createClient } from "@supabase/supabase-js";

function fail(message:string,status:number){return NextResponse.json({error:message},{status});}
function hashToken(token:string){return createHash("sha256").update(token).digest("hex");}
function clients(){
  const url=process.env.NEXT_PUBLIC_SUPABASE_URL,anon=process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY,service=process.env.SUPABASE_SERVICE_ROLE_KEY;
  if(!url||!anon||!service)throw new Error("Server configuration is incomplete.");
  return {auth:createClient(url,anon,{auth:{persistSession:false,autoRefreshToken:false}}),admin:createClient(url,service,{auth:{persistSession:false,autoRefreshToken:false}})};
}
export async function GET(request:NextRequest){
  try{
    const token=request.nextUrl.searchParams.get("token")||"";
    if(!/^[a-f0-9]{64}$/i.test(token))return fail("Invalid invitation link.",400);
    const {admin}=clients();
    const {data,error}=await admin.from("business_invitations").select("id,business_id,email,role,status,expires_at,businesses(name)").eq("token_hash",hashToken(token)).maybeSingle();
    if(error||!data)return fail("Invitation not found or already used.",404);
    if(data.status!=="pending"||new Date(data.expires_at).getTime()<Date.now())return fail("This invitation has expired or is no longer active.",410);
    const businessRelation = data.businesses as unknown as { name?: string } | { name?: string }[] | null;
    const businessName = Array.isArray(businessRelation) ? businessRelation[0]?.name : businessRelation?.name;
    return NextResponse.json({invitation:{business_name:businessName,email:data.email,role:data.role,expires_at:data.expires_at}});
  }catch(e){return fail(e instanceof Error?e.message:"Unexpected server error.",500);}
}
export async function POST(request:NextRequest){
  try{
    const {auth,admin}=clients();
    const header=request.headers.get("authorization");
    if(!header?.startsWith("Bearer "))return fail("Please sign in to accept this invitation.",401);
    const {data:authData,error:authError}=await auth.auth.getUser(header.slice(7));
    if(authError||!authData.user?.email)return fail("Invalid or expired login session.",401);
    const body=await request.json();const token=typeof body.token==="string"?body.token:"";
    if(!/^[a-f0-9]{64}$/i.test(token))return fail("Invalid invitation link.",400);
    const {data:invitation,error}=await admin.from("business_invitations").select("id,business_id,email,role,status,expires_at,invited_by").eq("token_hash",hashToken(token)).maybeSingle();
    if(error||!invitation)return fail("Invitation not found or already used.",404);
    if(invitation.status!=="pending"||new Date(invitation.expires_at).getTime()<Date.now())return fail("This invitation has expired or is no longer active.",410);
    if(authData.user.email.toLowerCase()!==invitation.email.toLowerCase())return fail("Please sign in using the email address this invitation was sent to.",403);
    const {data:existing,error:existingError}=await admin.from("business_memberships").select("id").eq("business_id",invitation.business_id).eq("user_id",authData.user.id).maybeSingle();
    if(existingError)return fail("Unable to check existing membership.",500);
    if(existing)return fail("This account already has a membership for this business. Ask the business Owner to manage the existing membership.",409);
    const {data:assignments,error:assignmentError}=await admin.from("business_invitation_branches").select("branch_id").eq("invitation_id",invitation.id);
    if(assignmentError)return fail("Unable to load invitation branch access.",500);
    const branchIds=(assignments??[]).map(row=>row.branch_id);
    if(invitation.role!=="owner"&&branchIds.length===0)return fail("Invitation has no branch assignments. Contact the business Owner.",400);
    const {data:branches,error:branchError}=branchIds.length?await admin.from("business_branches").select("id").eq("business_id",invitation.business_id).eq("is_active",true).in("id",branchIds):{data:[],error:null};
    if(branchError||(branches??[]).length!==branchIds.length)return fail("One or more invited branches are no longer active. Contact the business Owner.",409);
    const {data:membership,error:membershipError}=await admin.from("business_memberships").insert({business_id:invitation.business_id,user_id:authData.user.id,role:invitation.role,is_active:true,created_by:invitation.invited_by}).select("id").single();
    if(membershipError||!membership)return fail("Unable to create your business membership.",500);
    if(branchIds.length){
      const {error:insertError}=await admin.from("business_membership_branches").insert(branchIds.map(branch_id=>({membership_id:membership.id,branch_id})));
      if(insertError){await admin.from("business_memberships").delete().eq("id",membership.id);return fail("Unable to assign your business branches.",500);}
    }
    const {data:acceptedInvitation,error:updateError}=await admin.from("business_invitations").update({status:"accepted",accepted_by:authData.user.id}).eq("id",invitation.id).eq("status","pending").select("id").maybeSingle();
    if(updateError||!acceptedInvitation){await admin.from("business_membership_branches").delete().eq("membership_id",membership.id);await admin.from("business_memberships").delete().eq("id",membership.id);return fail("This invitation was already accepted or could not be completed. Please ask the business Owner for a new invitation.",409);}
    await admin.from("business_audit_logs").insert({business_id:invitation.business_id,actor_user_id:authData.user.id,action:"business_invitation_accepted",entity_type:"business_membership",entity_id:String(membership.id),details:{invitation_id:invitation.id,role:invitation.role,branch_ids:branchIds}});
    return NextResponse.json({success:true,message:"Invitation accepted. Your business dashboard is ready."});
  }catch(e){console.error("Invitation acceptance:",e);return fail(e instanceof Error?e.message:"Unexpected server error.",500);}
}
