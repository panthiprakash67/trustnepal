import { NextRequest, NextResponse } from "next/server";
import { createClient } from "@supabase/supabase-js";

function fail(message: string, status: number) {
  return NextResponse.json({ error: message }, { status });
}

export async function GET(request: NextRequest) {
  try {
    const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
    const anon = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
    const service = process.env.SUPABASE_SERVICE_ROLE_KEY;
    if (!url || !anon || !service) return fail("Server configuration is incomplete.", 500);
    const header = request.headers.get("authorization");
    if (!header?.startsWith("Bearer ")) return fail("Authentication required.", 401);
    const auth = createClient(url, anon, { auth: { persistSession: false, autoRefreshToken: false } });
    const { data: authData, error: authError } = await auth.auth.getUser(header.slice(7));
    if (authError || !authData.user) return fail("Invalid or expired login session.", 401);
    const admin = createClient(url, service, { auth: { persistSession: false, autoRefreshToken: false } });

    const businessId = Number(request.nextUrl.searchParams.get("business_id"));
    if (!Number.isSafeInteger(businessId) || businessId <= 0) return fail("Invalid business.", 400);

    const { data: membership, error: membershipError } = await admin.from("business_memberships")
      .select("id, role").eq("business_id", businessId).eq("user_id", authData.user.id)
      .eq("is_active", true).maybeSingle();
    if (membershipError) return fail("Unable to verify business access.", 500);
    if (!membership || !["owner", "branch_manager"].includes(membership.role)) {
      return fail("You do not have analytics access for this business.", 403);
    }

    let branchIds: number[] | null = null;
    if (membership.role === "branch_manager") {
      const { data: assignments, error } = await admin.from("business_membership_branches")
        .select("branch_id").eq("membership_id", membership.id);
      if (error) return fail("Unable to load your branch assignments.", 500);
      branchIds = (assignments ?? []).map((row) => row.branch_id);
    }

    const { data: branches, error: branchError } = await admin.from("business_branches")
      .select("id, business_id, branch_name, is_active")
      .eq("business_id", businessId).eq("is_active", true);
    if (branchError) return fail("Unable to load business branches.", 500);
    const visibleBranches = (branches ?? []).filter((branch) => branchIds === null || branchIds.includes(branch.id));
    const visibleIds = visibleBranches.map((branch) => branch.id);

    let query = admin.from("reviews")
      .select("id, business_id, branch_id, rating, created_at")
      .eq("business_id", businessId).eq("status", "approved")
      .order("created_at", { ascending: true });
    if (branchIds !== null) {
      query = visibleIds.length
        ? query.or(`branch_id.is.null,branch_id.in.(${visibleIds.join(",")})`)
        : query.is("branch_id", null);
    }
    const { data: reviews, error: reviewError } = await query;
    if (reviewError) return fail("Unable to load approved review analytics.", 500);

    return NextResponse.json({
      role: membership.role,
      branches: visibleBranches,
      reviews: (reviews ?? []).map((review) => ({ ...review, rating: Number(review.rating) })),
    });
  } catch (error) {
    console.error("Business Analytics API:", error);
    return fail(error instanceof Error ? error.message : "Unexpected server error.", 500);
  }
}
