import { NextRequest, NextResponse } from "next/server";
import { createClient } from "@supabase/supabase-js";

type BusinessRole = "owner" | "branch_manager" | "review_responder";

const allowedRoles: BusinessRole[] = [
  "owner",
  "branch_manager",
  "review_responder",
];

function jsonError(message: string, status: number) {
  return NextResponse.json({ error: message }, { status });
}

async function getClients(request: NextRequest) {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const anonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;

  if (!url || !anonKey || !serviceKey) {
    throw new Error("Server configuration is incomplete.");
  }

  const authorization = request.headers.get("authorization");
  if (!authorization?.startsWith("Bearer ")) {
    return { error: jsonError("Authentication required.", 401) } as const;
  }

  const token = authorization.slice(7);
  const authClient = createClient(url, anonKey, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
  const { data, error } = await authClient.auth.getUser(token);

  if (error || !data.user) {
    return { error: jsonError("Invalid or expired login session.", 401) } as const;
  }

  const admin = createClient(url, serviceKey, {
    auth: { persistSession: false, autoRefreshToken: false },
  });

  return { user: data.user, admin } as const;
}

async function verifyOwner(
  admin: ReturnType<typeof createClient>,
  userId: string,
  businessId: number
) {
  const { data, error } = await admin
    .from("business_memberships")
    .select("id")
    .eq("business_id", businessId)
    .eq("user_id", userId)
    .eq("role", "owner")
    .eq("is_active", true)
    .maybeSingle();

  if (error) throw new Error("Unable to verify business ownership.");
  return Boolean(data);
}

async function validBranches(
  admin: ReturnType<typeof createClient>,
  businessId: number,
  branchIds: number[]
) {
  if (branchIds.some((id) => !Number.isSafeInteger(id) || id <= 0)) {
    return false;
  }
  if (new Set(branchIds).size !== branchIds.length) return false;
  if (branchIds.length === 0) return true;

  const { data, error } = await admin
    .from("business_branches")
    .select("id")
    .eq("business_id", businessId)
    .eq("is_active", true)
    .in("id", branchIds);

  return !error && (data?.length ?? 0) === branchIds.length;
}

export async function GET(request: NextRequest) {
  try {
    const clients = await getClients(request);
    if ("error" in clients) return clients.error;

    const businessId = Number(request.nextUrl.searchParams.get("business_id"));
    if (!Number.isSafeInteger(businessId) || businessId <= 0) {
      return jsonError("Please select a valid business.", 400);
    }

    if (!(await verifyOwner(clients.admin, clients.user.id, businessId))) {
      return jsonError("Only an active Business Owner can manage this team.", 403);
    }

    const { data: memberships, error } = await clients.admin
      .from("business_memberships")
      .select("id, business_id, user_id, role, is_active, created_at")
      .eq("business_id", businessId)
      .order("created_at", { ascending: true });

    if (error) return jsonError("Unable to load business team.", 500);

    const userIds = [...new Set((memberships ?? []).map((item) => item.user_id))];
    const { data: profiles, error: profileError } = userIds.length
      ? await clients.admin
          .from("public_profiles")
          .select("user_id, full_name")
          .in("user_id", userIds)
      : { data: [], error: null };

    if (profileError) return jsonError("Unable to load team member profiles.", 500);

    const profileMap = new Map(
      (profiles ?? []).map((profile) => [profile.user_id, profile.full_name])
    );

    const membershipIds = (memberships ?? []).map((item) => item.id);
    const { data: assignments, error: assignmentError } = membershipIds.length
      ? await clients.admin
          .from("business_membership_branches")
          .select("id, membership_id, branch_id")
          .in("membership_id", membershipIds)
      : { data: [], error: null };

    if (assignmentError) return jsonError("Unable to load team branch assignments.", 500);

    return NextResponse.json({
      members: (memberships ?? []).map((item) => ({
        ...item,
        full_name: profileMap.get(item.user_id) || "TrustNepal User",
        branch_ids: (assignments ?? [])
          .filter((assignment) => assignment.membership_id === item.id)
          .map((assignment) => assignment.branch_id),
      })),
    });
  } catch (error) {
    console.error("Business Team GET Error:", error);
    return jsonError(error instanceof Error ? error.message : "Unexpected server error.", 500);
  }
}

export async function PATCH(request: NextRequest) {
  try {
    const clients = await getClients(request);
    if ("error" in clients) return clients.error;

    const body = await request.json();
    const businessId = Number(body.business_id);
    const membershipId = Number(body.membership_id);
    const role = body.role as BusinessRole;
    const branchIds: number[] = Array.isArray(body.branch_ids)
      ? body.branch_ids.map(Number)
      : [];

    if (!Number.isSafeInteger(businessId) || businessId <= 0 ||
        !Number.isSafeInteger(membershipId) || membershipId <= 0) {
      return jsonError("Invalid business or membership.", 400);
    }
    if (!allowedRoles.includes(role)) return jsonError("Invalid business role.", 400);
    if (role === "owner" && branchIds.length > 0) {
      return jsonError("Business Owners have access to all branches; do not assign individual branches.", 400);
    }
    if (role !== "owner" && branchIds.length === 0) {
      return jsonError("Assign at least one active branch to this role.", 400);
    }
    if (!(await verifyOwner(clients.admin, clients.user.id, businessId))) {
      return jsonError("Only an active Business Owner can manage this team.", 403);
    }
    if (!(await validBranches(clients.admin, businessId, branchIds))) {
      return jsonError("One or more selected branches are invalid or inactive.", 400);
    }

    const { data: target, error: targetError } = await clients.admin
      .from("business_memberships")
      .select("id, user_id, role, is_active")
      .eq("id", membershipId)
      .eq("business_id", businessId)
      .maybeSingle();

    if (targetError || !target) return jsonError("Team member not found.", 404);

    if (target.role === "owner" && target.is_active && role !== "owner") {
      const { count, error: countError } = await clients.admin
        .from("business_memberships")
        .select("id", { count: "exact", head: true })
        .eq("business_id", businessId)
        .eq("role", "owner")
        .eq("is_active", true);
      if (countError) return jsonError("Unable to verify active owners.", 500);
      if ((count ?? 0) <= 1) {
        return jsonError("This is the last active Business Owner. Assign another active Owner before changing this role.", 409);
      }
    }

    const { error: updateError } = await clients.admin
      .from("business_memberships")
      .update({ role, is_active: true })
      .eq("id", membershipId)
      .eq("business_id", businessId);
    if (updateError) return jsonError("Unable to update team member role.", 500);

    const { error: deleteAssignmentsError } = await clients.admin
      .from("business_membership_branches")
      .delete()
      .eq("membership_id", membershipId);
    if (deleteAssignmentsError) return jsonError("Role updated, but old branch assignments could not be cleared. Please retry.", 500);

    if (branchIds.length) {
      const { error: insertAssignmentsError } = await clients.admin
        .from("business_membership_branches")
        .insert(branchIds.map((branchId) => ({ membership_id: membershipId, branch_id: branchId })));
      if (insertAssignmentsError) return jsonError("Role updated, but branch assignments could not be saved. Please reload and retry.", 500);
    }

    await clients.admin.from("business_audit_logs").insert({
      business_id: businessId,
      actor_user_id: clients.user.id,
      action: "business_team_member_updated",
      entity_type: "business_membership",
      entity_id: String(membershipId),
      details: { target_user_id: target.user_id, previous_role: target.role, role, branch_ids: branchIds },
    });

    return NextResponse.json({ success: true, message: "Team member updated successfully." });
  } catch (error) {
    console.error("Business Team PATCH Error:", error);
    return jsonError(error instanceof Error ? error.message : "Unexpected server error.", 500);
  }
}

export async function DELETE(request: NextRequest) {
  try {
    const clients = await getClients(request);
    if ("error" in clients) return clients.error;

    const body = await request.json();
    const businessId = Number(body.business_id);
    const membershipId = Number(body.membership_id);

    if (!Number.isSafeInteger(businessId) || businessId <= 0 ||
        !Number.isSafeInteger(membershipId) || membershipId <= 0) {
      return jsonError("Invalid business or membership.", 400);
    }
    if (!(await verifyOwner(clients.admin, clients.user.id, businessId))) {
      return jsonError("Only an active Business Owner can manage this team.", 403);
    }

    const { data: target, error: targetError } = await clients.admin
      .from("business_memberships")
      .select("id, user_id, role, is_active")
      .eq("id", membershipId)
      .eq("business_id", businessId)
      .maybeSingle();
    if (targetError || !target) return jsonError("Team member not found.", 404);

    if (target.role === "owner" && target.is_active) {
      const { count, error: countError } = await clients.admin
        .from("business_memberships")
        .select("id", { count: "exact", head: true })
        .eq("business_id", businessId)
        .eq("role", "owner")
        .eq("is_active", true);
      if (countError) return jsonError("Unable to verify active owners.", 500);
      if ((count ?? 0) <= 1) {
        return jsonError("The last active Business Owner cannot be deactivated.", 409);
      }
    }

    const { error: updateError } = await clients.admin
      .from("business_memberships")
      .update({ is_active: false })
      .eq("id", membershipId)
      .eq("business_id", businessId);
    if (updateError) return jsonError("Unable to deactivate team member.", 500);

    await clients.admin
      .from("business_membership_branches")
      .delete()
      .eq("membership_id", membershipId);

    await clients.admin.from("business_audit_logs").insert({
      business_id: businessId,
      actor_user_id: clients.user.id,
      action: "business_team_member_deactivated",
      entity_type: "business_membership",
      entity_id: String(membershipId),
      details: { target_user_id: target.user_id, previous_role: target.role },
    });

    return NextResponse.json({ success: true, message: "Team member deactivated." });
  } catch (error) {
    console.error("Business Team DELETE Error:", error);
    return jsonError(error instanceof Error ? error.message : "Unexpected server error.", 500);
  }
}
