import { NextRequest, NextResponse } from "next/server";
import { createClient } from "@supabase/supabase-js";

const fail = (error: string, status: number) =>
  NextResponse.json({ error }, { status });

async function getContext(request: NextRequest) {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const anon = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  const service = process.env.SUPABASE_SERVICE_ROLE_KEY;

  if (!url || !anon || !service) {
    return { error: fail("Server configuration is incomplete.", 500) };
  }

  const header = request.headers.get("authorization");

  if (!header?.startsWith("Bearer ")) {
    return { error: fail("Authentication required.", 401) };
  }

  const token = header.slice(7);

  const auth = createClient(url, anon, {
    auth: { persistSession: false, autoRefreshToken: false },
  });

  const { data, error } = await auth.auth.getUser(token);

  if (error || !data.user) {
    return { error: fail("Invalid or expired login session.", 401) };
  }

  const user = createClient(url, anon, {
    global: { headers: { Authorization: "Bearer " + token } },
    auth: { persistSession: false, autoRefreshToken: false },
  });

  const { data: roles, error: roleError } = await user
    .from("user_roles")
    .select("role")
    .eq("user_id", data.user.id)
    .in("role", ["super_admin", "moderator"])
    .limit(1);

  if (roleError) {
    return { error: fail("Unable to verify moderation permissions.", 500) };
  }

  if (!roles?.length) {
    return { error: fail("Only Super Admin and Moderators can manage replies.", 403) };
  }

  const db = createClient(url, service, {
    auth: { persistSession: false, autoRefreshToken: false },
  });

  return { db, user };
}

export async function GET(request: NextRequest) {
  try {
    const ctx = await getContext(request);
    if ("error" in ctx) return ctx.error;

    const { data: replies, error } = await ctx.db
      .from("review_replies")
      .select("id, review_id, user_id, business_id, parent_reply_id, reply_text, status, created_at")
      .order("created_at", { ascending: false })
      .limit(1000);

    if (error) {
      console.error("Replies list query failed:", error.message);
      return fail("Unable to load replies.", 500);
    }

    const rows = replies ?? [];
    const reviewIds = [...new Set(rows.map((r) => Number(r.review_id)))];
    const businessIds = [
      ...new Set(rows.map((r) => r.business_id).filter((id) => id !== null)),
    ];
    const userIds = [...new Set(rows.map((r) => r.user_id))];
    const replyIds = rows.map((r) => Number(r.id));

    const [reviews, businesses, profiles, aiLogs, history] =
      await Promise.all([
        reviewIds.length
          ? ctx.db.from("reviews")
              .select("id, business_id, rating, title, review_text, status, created_at, branch_id")
              .in("id", reviewIds)
          : Promise.resolve({ data: [], error: null }),

        businessIds.length
          ? ctx.db.from("businesses")
              .select("id, name")
              .in("id", businessIds)
          : Promise.resolve({ data: [], error: null }),

        userIds.length
          ? ctx.db.from("public_profiles")
              .select("user_id, full_name")
              .in("user_id", userIds)
          : Promise.resolve({ data: [], error: null }),

        replyIds.length
          ? ctx.db.from("review_reply_ai_moderation_logs")
              .select("id, reply_id, model, flagged, categories, decision, created_at")
              .in("reply_id", replyIds)
              .order("created_at", { ascending: false })
          : Promise.resolve({ data: [], error: null }),

        replyIds.length
          ? ctx.db.from("review_reply_moderation_logs")
              .select("id, reply_id, moderator_id, old_status, new_status, reason, created_at")
              .in("reply_id", replyIds)
              .order("created_at", { ascending: false })
          : Promise.resolve({ data: [], error: null }),
      ]);

    const errors = [
      reviews.error,
      businesses.error,
      profiles.error,
      aiLogs.error,
      history.error,
    ].filter(Boolean);

    if (errors.length) {
      console.error("Reply details query failed:", errors);
      return fail("Unable to load reply details and moderation history.", 500);
    }

    const reviewMap = new Map(
      (reviews.data ?? []).map((item) => [item.id, item])
    );
    const businessMap = new Map(
      (businesses.data ?? []).map((item) => [item.id, item])
    );
    const profileMap = new Map(
      (profiles.data ?? []).map((item) => [item.user_id, item.full_name])
    );

    const aiMap = new Map<number, Record<string, unknown>>();
    for (const log of aiLogs.data ?? []) {
      if (!aiMap.has(Number(log.reply_id))) {
        aiMap.set(Number(log.reply_id), log);
      }
    }

    const historyMap = new Map<number, Record<string, unknown>[]>();
    for (const log of history.data ?? []) {
      const id = Number(log.reply_id);
      historyMap.set(id, [...(historyMap.get(id) ?? []), log]);
    }

    const result = rows.map((reply) => ({
      ...reply,
      author_name: profileMap.get(reply.user_id) || "The Trust Nepal Member",
      reply_type: reply.business_id === null ? "public_user" : "business",
      business:
        reply.business_id === null
          ? null
          : businessMap.get(reply.business_id) ?? null,
      parent_review: reviewMap.get(reply.review_id) ?? null,
      ai_moderation: aiMap.get(Number(reply.id)) ?? null,
      moderation_history: historyMap.get(Number(reply.id)) ?? [],
    }));

    return NextResponse.json({ success: true, replies: result });
  } catch (error) {
    console.error("Business replies GET failed:", error);
    return fail("Unable to load business replies.", 500);
  }
}

export async function POST(request: NextRequest) {
  try {
    const ctx = await getContext(request);
    if ("error" in ctx) return ctx.error;

    let body: Record<string, unknown>;

    try {
      body = await request.json();
    } catch {
      return fail("Invalid request body.", 400);
    }

    const replyId = Number(body.reply_id);
    const status = body.new_status;
    const reason =
      typeof body.reason === "string" ? body.reason.trim() : "";

    if (!Number.isSafeInteger(replyId) || replyId <= 0) {
      return fail("Invalid reply ID.", 400);
    }

    if (!["approved", "hidden", "rejected"].includes(String(status))) {
      return fail("Invalid moderation decision.", 400);
    }

    if (
      (status === "hidden" || status === "rejected") &&
      !reason
    ) {
      return fail("A reason is required to hide or reject a reply.", 400);
    }

    if (reason.length > 2000) {
      return fail("Moderation reason cannot exceed 2000 characters.", 400);
    }

    const { data, error } = await ctx.user.rpc(
      "moderate_business_reply",
      {
        _reply_id: replyId,
        _new_status: status,
        _reason: reason || null,
      }
    );

    if (error || !data?.success) {
      console.error("Reply moderation RPC failed:", error?.message);
      return fail(error?.message ?? "Unable to update this reply.", 400);
    }

    return NextResponse.json({
      success: true,
      message: "Reply " + status + " successfully.",
    });
  } catch (error) {
    console.error("Business replies POST failed:", error);
    return fail("Unable to moderate this reply.", 500);
  }
}