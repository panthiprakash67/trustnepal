import { NextRequest, NextResponse } from "next/server";
import { createClient } from "@supabase/supabase-js";
import { findProfanityTerms } from "../../../lib/profanity-detection";

type SubmitBody = {
  business_id?: unknown;
  rating?: unknown;
  title?: unknown;
  review_text?: unknown;
  branch_id?: unknown;
};

function jsonResponse(body: Record<string, unknown>, status = 200) {
  return NextResponse.json(body, { status });
}

export async function POST(request: NextRequest) {
  try {
    const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
    const anonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;

    if (!supabaseUrl || !anonKey) {
      return jsonResponse({ error: "Review submission is temporarily unavailable." }, 500);
    }

    const authorization = request.headers.get("authorization");
    if (!authorization?.startsWith("Bearer ")) {
      return jsonResponse({ error: "Please sign in before submitting a review." }, 401);
    }

    const accessToken = authorization.slice(7);
    const authClient = createClient(supabaseUrl, anonKey, {
      auth: { persistSession: false, autoRefreshToken: false },
    });

    const { data: authData, error: authError } =
      await authClient.auth.getUser(accessToken);

    if (authError || !authData.user) {
      return jsonResponse({ error: "Your login session has expired. Please sign in again." }, 401);
    }

    let body: SubmitBody;
    try {
      body = (await request.json()) as SubmitBody;
    } catch {
      return jsonResponse({ error: "Invalid review submission." }, 400);
    }

    const businessId = Number(body.business_id);
    const rating = Number(body.rating);
    const title = typeof body.title === "string" ? body.title.trim() : "";
    const reviewText =
      typeof body.review_text === "string" ? body.review_text.trim() : "";
    const branchId =
      body.branch_id === null || body.branch_id === undefined || body.branch_id === ""
        ? null
        : Number(body.branch_id);

    if (!Number.isSafeInteger(businessId) || businessId <= 0) {
      return jsonResponse({ error: "Invalid business selected." }, 400);
    }
    if (
      !Number.isFinite(rating) ||
      rating < 0.5 ||
      rating > 5 ||
      Math.round(rating * 2) !== rating * 2
    ) {
      return jsonResponse({ error: "Please select a valid rating." }, 400);
    }
    if (!title || title.length > 150 || !reviewText || reviewText.length > 5000) {
      return jsonResponse({ error: "Please provide a title and review within the allowed length." }, 400);
    }
    if (branchId !== null && (!Number.isSafeInteger(branchId) || branchId <= 0)) {
      return jsonResponse({ error: "Invalid branch selected." }, 400);
    }

    const userClient = createClient(supabaseUrl, anonKey, {
      global: { headers: { Authorization: `Bearer ${accessToken}` } },
      auth: { persistSession: false, autoRefreshToken: false },
    });

    // The database permissions deliberately prevent users from setting status or timestamps.
    // The authenticated user's ID is always taken from the verified access token.
    const { data: insertedReview, error: insertError } = await userClient
      .from("reviews")
      .insert({
        business_id: businessId,
        user_id: authData.user.id,
        rating,
        title,
        review_text: reviewText,
        branch_id: branchId,
      })
      .select("id")
      .single();

    if (insertError || !insertedReview) {
      console.error("Review insert failed:", insertError?.message ?? "No review returned.");
      return jsonResponse(
        { error: "Unable to submit your review. Please check your selected business or branch and try again." },
        400
      );
    }

    const openAiKey = process.env.OPENAI_API_KEY;
    const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY;


// Check explicit profanity locally before calling the AI moderation API.
    const profanityTerms = findProfanityTerms(`${title}\n${reviewText}`);

    if (profanityTerms.length > 0 && serviceRoleKey) {
      const serviceClient = createClient(supabaseUrl, serviceRoleKey, {
        auth: { persistSession: false, autoRefreshToken: false },
      });

      const { data: moderationResult, error: moderationRecordError } =
        await serviceClient.rpc("trustnepal_record_ai_review_moderation", {
          p_review_id: insertedReview.id,
          p_model: "trustnepal-profanity-dictionary-v1",
          p_flagged: true,
          p_categories: {
            profanity: true,
            matched_terms: profanityTerms,
          },
        });

      if (moderationRecordError || !moderationResult?.success) {
        console.error(
          "Unable to record profanity moderation:",
          moderationRecordError?.message ?? "Moderation RPC did not confirm success."
        );
        return jsonResponse({ success: true, decision: "moderation_unavailable" });
      }

      return jsonResponse({
        success: true,
        decision: moderationResult.decision,
        moderationReason: "profanity",
      });
    }
    // Fail closed: without either server secret, the review remains pending.
    if (!openAiKey || !serviceRoleKey) {
      if (!openAiKey) console.error("Review AI moderation unavailable: OPENAI_API_KEY is not configured.");
      if (!serviceRoleKey) console.error("Review AI moderation unavailable: SUPABASE_SERVICE_ROLE_KEY is not configured.");
      return jsonResponse({ success: true, decision: "moderation_unavailable" });
    }

    try {
      const moderationResponse = await fetch("https://api.openai.com/v1/moderations", {
        method: "POST",
        headers: {
          Authorization: `Bearer ${openAiKey}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          model: "omni-moderation-latest",
          input: `${title}\n\n${reviewText}`,
        }),
        signal: AbortSignal.timeout(10000),
      });

      if (!moderationResponse.ok) {
        const errorText = await moderationResponse.text();
        console.error(
          "OpenAI review moderation request failed:",
          moderationResponse.status,
          errorText.slice(0, 500)
        );
        return jsonResponse({ success: true, decision: "moderation_unavailable" });
      }

      const moderationData = (await moderationResponse.json()) as {
        results?: Array<{
          flagged?: boolean;
          categories?: Record<string, boolean>;
        }>;
      };
      const result = moderationData.results?.[0];

      if (!result || typeof result.flagged !== "boolean") {
        console.error("OpenAI review moderation returned an unexpected response.");
        return jsonResponse({ success: true, decision: "moderation_unavailable" });
      }

      const serviceClient = createClient(supabaseUrl, serviceRoleKey, {
        auth: { persistSession: false, autoRefreshToken: false },
      });

      const { data: moderationResult, error: moderationRecordError } =
        await serviceClient.rpc("trustnepal_record_ai_review_moderation", {
          p_review_id: insertedReview.id,
          p_model: "omni-moderation-latest",
          p_flagged: result.flagged,
          p_categories: result.categories ?? {},
        });

      if (moderationRecordError || !moderationResult?.success) {
        console.error(
          "Unable to record AI review moderation:",
          moderationRecordError?.message ?? "Moderation RPC did not confirm success."
        );
        return jsonResponse({ success: true, decision: "moderation_unavailable" });
      }

      return jsonResponse({
        success: true,
        decision: moderationResult.decision,
      });
    } catch (moderationError) {
      console.error(
        "Review AI moderation failed; review remains pending:",
        moderationError instanceof Error ? moderationError.message : moderationError
      );
      return jsonResponse({ success: true, decision: "moderation_unavailable" });
    }
  } catch (error) {
    console.error(
      "Review submission API failed:",
      error instanceof Error ? error.message : error
    );
    return jsonResponse({ error: "Unable to submit your review. Please try again." }, 500);
  }
}
