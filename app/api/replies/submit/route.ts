import { NextRequest, NextResponse } from "next/server";
import { createClient } from "@supabase/supabase-js";
import { findProfanityTerms } from "../../../lib/profanity-detection";

const fail = (error: string, status: number) =>
  NextResponse.json({ error }, { status });

function validId(value: unknown): number | null {
  const id = Number(value);
  return Number.isSafeInteger(id) && id > 0 ? id : null;
}

export async function POST(request: NextRequest) {
  try {
    const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
    const anon = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
    const service = process.env.SUPABASE_SERVICE_ROLE_KEY;

    if (!url || !anon || !service) {
      return fail("Reply submission is temporarily unavailable.", 500);
    }

    const header = request.headers.get("authorization");
    if (!header?.startsWith("Bearer ")) {
      return fail("Please sign in before replying.", 401);
    }

    const token = header.slice(7);
    const auth = createClient(url, anon, {
      auth: { persistSession: false, autoRefreshToken: false },
    });

    const { data: authData, error: authError } =
      await auth.auth.getUser(token);

    if (authError || !authData.user) {
      return fail("Your login session has expired. Please sign in again.", 401);
    }

    let body: {
      review_id?: unknown;
      parent_reply_id?: unknown;
      business_id?: unknown;
      reply_text?: unknown;
    };

    try {
      body = await request.json();
    } catch {
      return fail("Invalid reply submission.", 400);
    }

    const reviewId = validId(body.review_id);
    const parentId =
      body.parent_reply_id == null || body.parent_reply_id === ""
        ? null
        : validId(body.parent_reply_id);
    const businessId =
      body.business_id == null || body.business_id === ""
        ? null
        : validId(body.business_id);
    const replyText =
      typeof body.reply_text === "string" ? body.reply_text.trim() : "";

    if (!reviewId) return fail("Invalid review selected.", 400);

    if (
      body.parent_reply_id != null &&
      body.parent_reply_id !== "" &&
      !parentId
    ) {
      return fail("Invalid parent reply.", 400);
    }

    if (
      body.business_id != null &&
      body.business_id !== "" &&
      !businessId
    ) {
      return fail("Invalid business selected.", 400);
    }

    if (!replyText || replyText.length > 3000) {
      return fail("Please write a reply within 3000 characters.", 400);
    }

    const db = createClient(url, service, {
      auth: { persistSession: false, autoRefreshToken: false },
    });

    const { data: review, error: reviewError } = await db
      .from("reviews")
      .select("id, business_id, branch_id, status")
      .eq("id", reviewId)
      .maybeSingle();

    if (reviewError) return fail("Unable to verify the review.", 500);

    if (!review || review.status !== "approved") {
      return fail("Replies can only be submitted to approved reviews.", 400);
    }

    // Verify business membership for business replies.
    if (businessId !== null) {
      if (Number(review.business_id) !== businessId) {
        return fail("This reply does not belong to the selected business.", 403);
      }

      const { data: memberships, error: memberError } = await db
        .from("business_memberships")
        .select("id, role")
        .eq("user_id", authData.user.id)
        .eq("business_id", businessId)
        .eq("is_active", true);

      if (memberError) {
        return fail("Unable to verify business membership.", 500);
      }

      const allowed = (memberships ?? []).filter((m) =>
        ["owner", "review_responder", "branch_manager"].includes(m.role)
      );

      if (!allowed.length) {
        return fail("You do not have permission to reply for this business.", 403);
      }

      const broadAccess = allowed.some((m) =>
        ["owner", "review_responder"].includes(m.role)
      );

      if (!broadAccess) {
        if (!review.branch_id) {
          return fail("Branch Managers can only reply to reviews from assigned branches.", 403);
        }

        const membershipIds = allowed.map((m) => m.id);

        const { data: assigned, error: assignmentError } = await db
          .from("business_membership_branches")
          .select("branch_id")
          .in("membership_id", membershipIds)
          .eq("branch_id", review.branch_id);

        if (assignmentError) {
          return fail("Unable to verify branch assignment.", 500);
        }

        if (!assigned?.length) {
          return fail("You are not assigned to this review's branch.", 403);
        }
      }
    }

    // Parent reply must belong to the same review and already be approved.
    if (parentId !== null) {
      const { data: parent, error: parentError } = await db
        .from("review_replies")
        .select("id, review_id, status")
        .eq("id", parentId)
        .maybeSingle();

      if (parentError) return fail("Unable to verify the reply thread.", 500);

      if (
        !parent ||
        Number(parent.review_id) !== reviewId ||
        parent.status !== "approved"
      ) {
        return fail("You can only reply to an approved reply in this review thread.", 400);
      }
    }

    // Insert as pending first. Only the moderation RPC can approve it.
    const { data: inserted, error: insertError } = await db
      .from("review_replies")
      .insert({
        review_id: reviewId,
        user_id: authData.user.id,
        business_id: businessId,
        parent_reply_id: parentId,
        reply_text: replyText,
        status: "pending",
      })
      .select("id")
      .single();

    if (insertError || !inserted) {
      console.error("Reply insert failed:", insertError?.message);
      return fail("Unable to submit your reply. Please try again.", 400);
    }

    const terms = findProfanityTerms(replyText);
    const openAiKey = process.env.OPENAI_API_KEY;

    // Profanity dictionary check runs before OpenAI.
    if (terms.length > 0) {
      const { data, error } = await db.rpc(
        "trustnepal_record_ai_reply_moderation",
        {
          p_reply_id: inserted.id,
          p_model: "trustnepal-profanity-dictionary-v1",
          p_flagged: true,
          p_categories: {
            profanity: true,
            matched_terms: terms,
          },
        }
      );

      if (error || !data?.success) {
        console.error("Reply profanity moderation log failed:", error?.message);
        return NextResponse.json({
          success: true,
          reply_id: inserted.id,
          decision: "moderation_unavailable",
          status: "pending",
        });
      }

      return NextResponse.json({
        success: true,
        reply_id: inserted.id,
        decision: data.decision,
        status: "pending",
      });
    }

    // Fail closed if AI moderation is unavailable.
    if (!openAiKey) {
      console.error("OPENAI_API_KEY is missing; reply remains pending.");
      return NextResponse.json({
        success: true,
        reply_id: inserted.id,
        decision: "moderation_unavailable",
        status: "pending",
      });
    }

    try {
      const aiResponse = await fetch(
        "https://api.openai.com/v1/moderations",
        {
          method: "POST",
          headers: {
            Authorization: "Bearer " + openAiKey,
            "Content-Type": "application/json",
          },
          body: JSON.stringify({
            model: "omni-moderation-latest",
            input: replyText,
          }),
          signal: AbortSignal.timeout(10000),
        }
      );

      if (!aiResponse.ok) {
        console.error(
          "OpenAI reply moderation failed:",
          aiResponse.status,
          (await aiResponse.text()).slice(0, 400)
        );

        return NextResponse.json({
          success: true,
          reply_id: inserted.id,
          decision: "moderation_unavailable",
          status: "pending",
        });
      }

      const result = (
        await aiResponse.json() as {
          results?: Array<{
            flagged?: boolean;
            categories?: Record<string, boolean>;
          }>;
        }
      ).results?.[0];

      if (!result || typeof result.flagged !== "boolean") {
        return NextResponse.json({
          success: true,
          reply_id: inserted.id,
          decision: "moderation_unavailable",
          status: "pending",
        });
      }

      const { data, error } = await db.rpc(
        "trustnepal_record_ai_reply_moderation",
        {
          p_reply_id: inserted.id,
          p_model: "omni-moderation-latest",
          p_flagged: result.flagged,
          p_categories: result.categories ?? {},
        }
      );

      if (error || !data?.success) {
        console.error("Reply AI moderation log failed:", error?.message);

        return NextResponse.json({
          success: true,
          reply_id: inserted.id,
          decision: "moderation_unavailable",
          status: "pending",
        });
      }

      return NextResponse.json({
        success: true,
        reply_id: inserted.id,
        decision: data.decision,
        status: result.flagged ? "pending" : "approved",
      });
    } catch (error) {
      console.error("Reply AI moderation failed:", error);

      return NextResponse.json({
        success: true,
        reply_id: inserted.id,
        decision: "moderation_unavailable",
        status: "pending",
      });
    }
  } catch (error) {
    console.error("Reply submission API failed:", error);
    return fail("Unable to submit your reply. Please try again.", 500);
  }
}