import { NextRequest, NextResponse } from "next/server";
import { createClient } from "@supabase/supabase-js";

function fail(message: string, status: number) {
  return NextResponse.json({ error: message }, { status });
}

async function context(request: NextRequest) {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const anon = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  const service = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !anon || !service) throw new Error("Server configuration is incomplete.");
  const header = request.headers.get("authorization");
  if (!header?.startsWith("Bearer ")) return { response: fail("Authentication required.", 401) } as const;
  const auth = createClient(url, anon, { auth: { persistSession: false, autoRefreshToken: false } });
  const { data, error } = await auth.auth.getUser(header.slice(7));
  if (error || !data.user) return { response: fail("Invalid or expired login session.", 401) } as const;
  const admin = createClient(url, service, { auth: { persistSession: false, autoRefreshToken: false } });
  return { admin, user: data.user } as const;
}

async function access(admin: any, userId: string, businessId: number, branchId?: number) {
  const { data: owner, error: ownerError } = await admin.from("business_memberships")
    .select("id").eq("business_id", businessId).eq("user_id", userId)
    .eq("role", "owner").eq("is_active", true).maybeSingle();
  if (ownerError) throw new Error("Unable to verify business permissions.");
  if (owner) return { owner: true, allowed: true };

  if (!branchId) return { owner: false, allowed: false };
  const { data: manager, error: managerError } = await admin.from("business_memberships")
    .select("id").eq("business_id", businessId).eq("user_id", userId)
    .eq("role", "branch_manager").eq("is_active", true).maybeSingle();
  if (managerError) throw new Error("Unable to verify branch manager permissions.");
  if (!manager) return { owner: false, allowed: false };
  const { data: assignment, error: assignmentError } = await admin.from("business_membership_branches")
    .select("id").eq("membership_id", manager.id).eq("branch_id", branchId).maybeSingle();
  if (assignmentError) throw new Error("Unable to verify branch assignment.");
  if (!assignment) return { owner: false, allowed: false };
  const { data: branch, error: branchError } = await admin.from("business_branches")
    .select("id").eq("id", branchId).eq("business_id", businessId).maybeSingle();
  if (branchError) throw new Error("Unable to verify branch ownership.");
  return { owner: false, allowed: Boolean(branch) };
}

export async function GET(request: NextRequest) {
  try {
    const ctx = await context(request);
    if ("response" in ctx) return ctx.response;
    const businessId = Number(request.nextUrl.searchParams.get("business_id"));
    if (!Number.isSafeInteger(businessId) || businessId <= 0) return fail("Invalid business.", 400);

    // Listing branches only requires an active business membership.
    // The old implementation called access() without a branchId, which denied every Branch Manager.
    const { data: membership, error: membershipError } = await ctx.admin.from("business_memberships")
      .select("id, role").eq("business_id", businessId).eq("user_id", ctx.user.id)
      .eq("is_active", true).maybeSingle();
    if (membershipError) return fail("Unable to verify business permissions.", 500);
    if (!membership || !["owner", "branch_manager"].includes(membership.role)) {
      return fail("You do not have access to this business.", 403);
    }
    const isOwner = membership.role === "owner";

    const { data, error } = await ctx.admin.from("business_branches")
      .select("id, business_id, branch_name, province, district, municipality, address, google_maps_url, latitude, longitude, phone, email, is_active, created_at")
      .eq("business_id", businessId).order("created_at", { ascending: true });
    if (error) return fail("Unable to load business branches.", 500);

    let visible = data ?? [];
    if (!isOwner) {
      const { data: assigned, error: assignmentError } = await ctx.admin.from("business_membership_branches")
        .select("branch_id").eq("membership_id", membership.id);
      if (assignmentError) return fail("Unable to load your branch assignments.", 500);
      const ids = new Set((assigned ?? []).map((row) => row.branch_id));
      visible = visible.filter((branch) => ids.has(branch.id));
    }
    return NextResponse.json({ branches: visible, can_create: isOwner });
  } catch (error) {
    console.error("Business branches GET:", error);
    return fail(error instanceof Error ? error.message : "Unexpected server error.", 500);
  }
}

export async function POST(request: NextRequest) {
  try {
    const ctx = await context(request);
    if ("response" in ctx) return ctx.response;
    const body = await request.json();
    const businessId = Number(body.business_id);
    const branchId = body.id == null ? null : Number(body.id);
    if (!Number.isSafeInteger(businessId) || businessId <= 0) return fail("Invalid business.", 400);
    if (branchId !== null && (!Number.isSafeInteger(branchId) || branchId <= 0)) return fail("Invalid branch.", 400);

    const branchName = typeof body.branch_name === "string" ? body.branch_name.trim() : "";
    if (!branchName) return fail("Branch name is required.", 400);

    const permission = await access(ctx.admin, ctx.user.id, businessId, branchId ?? undefined);
    if (!permission.allowed) return fail("You do not have permission to change this branch.", 403);
    if (branchId === null && !permission.owner) return fail("Only a Business Owner can add branches.", 403);

    const coordinates = (value: unknown, min: number, max: number) => {
      if (value === null || value === undefined || value === "") return null;
      const number = Number(value);
      return Number.isFinite(number) && number >= min && number <= max ? number : NaN;
    };
    const latitude = coordinates(body.latitude, -90, 90);
    const longitude = coordinates(body.longitude, -180, 180);
    if (Number.isNaN(latitude) || Number.isNaN(longitude)) return fail("Invalid map coordinates.", 400);

    const values = {
      branch_name: branchName,
      province: body.province || null,
      district: body.district || null,
      municipality: body.municipality || null,
      address: body.address || null,
      google_maps_url: body.google_maps_url || null,
      latitude,
      longitude,
      phone: body.phone || null,
      email: body.email || null,
    };

    const query = branchId === null
      ? ctx.admin.from("business_branches").insert({ ...values, business_id: businessId }).select("id").single()
      : ctx.admin.from("business_branches").update(values).eq("id", branchId).eq("business_id", businessId).select("id").single();
    const { data, error } = await query;
    if (error || !data) return fail("Unable to save branch details.", 500);

    await ctx.admin.from("business_audit_logs").insert({
      business_id: businessId, actor_user_id: ctx.user.id,
      action: branchId === null ? "business_branch_created" : "business_branch_updated",
      entity_type: "business_branch", entity_id: String(data.id),
      details: { branch_name: branchName },
    });
    return NextResponse.json({ success: true, branch_id: data.id });
  } catch (error) {
    console.error("Business branches POST:", error);
    return fail(error instanceof Error ? error.message : "Unexpected server error.", 500);
  }
}

export async function PATCH(request: NextRequest) {
  try {
    const ctx = await context(request);
    if ("response" in ctx) return ctx.response;
    const body = await request.json();
    const businessId = Number(body.business_id);
    const branchId = Number(body.branch_id);
    const isActive = body.is_active;
    if (!Number.isSafeInteger(businessId) || businessId <= 0 || !Number.isSafeInteger(branchId) || branchId <= 0 || typeof isActive !== "boolean") {
      return fail("Invalid branch update.", 400);
    }
    const permission = await access(ctx.admin, ctx.user.id, businessId, branchId);
    if (!permission.allowed) return fail("You do not have permission to change this branch.", 403);
    const { error } = await ctx.admin.from("business_branches").update({ is_active: isActive })
      .eq("id", branchId).eq("business_id", businessId);
    if (error) return fail("Unable to update branch status.", 500);
    await ctx.admin.from("business_audit_logs").insert({
      business_id: businessId, actor_user_id: ctx.user.id, action: isActive ? "business_branch_activated" : "business_branch_deactivated",
      entity_type: "business_branch", entity_id: String(branchId), details: {},
    });
    return NextResponse.json({ success: true });
  } catch (error) {
    console.error("Business branches PATCH:", error);
    return fail(error instanceof Error ? error.message : "Unexpected server error.", 500);
  }
}
