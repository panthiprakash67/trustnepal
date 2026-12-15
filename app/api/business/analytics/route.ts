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
    if (!membership || !["owner", "branch_manager", "review_responder"].includes(membership.role)) {
      return fail("You do not have analytics access for this business.", 403);
    }

    let branchIds: number[] | null = null;
    if (membership.role !== "owner") {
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

    const reviews: Array<{ id: number; business_id: number; branch_id: number | null; rating: number | string; created_at: string | null }> = [];
    const pageSize = 1000;
    let from = 0;
    while (true) {
      let query = admin.from("reviews")
        .select("id, business_id, branch_id, rating, created_at")
        .eq("business_id", businessId).eq("status", "approved")
        .order("created_at", { ascending: true }).order("id", { ascending: true })
        .range(from, from + pageSize - 1);
      if (branchIds !== null) {
        query = visibleIds.length
          ? query.in("branch_id", visibleIds)
          : query.eq("branch_id", -1);
      }
      const { data: page, error: reviewError } = await query;
      if (reviewError) return fail("Unable to load approved review analytics.", 500);
      reviews.push(...(page ?? []));
      if (!page || page.length < pageSize) break;
      from += pageSize;
    }

    return NextResponse.json({
      role: membership.role,
      branches: visibleBranches,
      reviews: reviews.map((review) => ({ ...review, rating: Number(review.rating) })),
    });
  } catch (error) {
    // Next.js uses this internal signal to mark request-dependent routes as dynamic.
    // Do not convert the prerender bailout into an API 500 response.
    if (error instanceof Error && "digest" in error && error.digest === "NEXT_PRERENDER_INTERRUPTED") {
      throw error;
    }
    console.error("Business Analytics API:", error);
    return fail(error instanceof Error ? error.message : "Unexpected server error.", 500);
  }
}
