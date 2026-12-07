import { NextRequest, NextResponse } from "next/server";
import { createClient } from "@supabase/supabase-js";


const BUCKET_NAME = "business-verification-documents";
const SIGNED_URL_EXPIRY = 900;

function response(message: string, status: number) {
  return NextResponse.json({ error: message }, { status });
}

async function getAdminContext(request: NextRequest) {
  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const anonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;

  if (!supabaseUrl || !anonKey || !serviceKey) {
    return {
      error: response("Server configuration is incomplete.", 500),
    };
  }

  const authorization = request.headers.get("authorization");

  if (!authorization?.startsWith("Bearer ")) {
    return {
      error: response("Authentication required.", 401),
    };
  }

  const accessToken = authorization.slice(7);

  const authClient = createClient(supabaseUrl, anonKey, {
    auth: {
      persistSession: false,
      autoRefreshToken: false,
    },
  });

  const { data: authData, error: authError } =
    await authClient.auth.getUser(accessToken);

  if (authError || !authData.user) {
    return {
      error: response("Invalid or expired login session.", 401),
    };
  }

  const userClient = createClient(supabaseUrl, anonKey, {
    global: {
      headers: {
        Authorization: `Bearer ${accessToken}`,
      },
    },
    auth: {
      persistSession: false,
      autoRefreshToken: false,
    },
  });

  const { data: platformRoles, error: roleError } = await userClient
    .from("user_roles")
    .select("role")
    .eq("user_id", authData.user.id)
    .in("role", ["admin", "super_admin"])
    .limit(1);

  if (roleError) {
    console.error("Business request role lookup failed:", roleError.message);

    return {
      error: response("Unable to verify Admin permissions.", 500),
    };
  }

  if (!platformRoles?.length) {
    return {
      error: response(
        "Only Admin or Super Admin can access business requests.",
        403
      ),
    };
  }

  const adminClient = createClient(supabaseUrl, serviceKey, {
    auth: {
      persistSession: false,
      autoRefreshToken: false,
    },
  });

  return {
    supabaseUrl,
    userId: authData.user.id,
    adminClient,
  };
}

export async function GET(request: NextRequest) {
  try {
    const context = await getAdminContext(request);

    if ("error" in context) {
      return context.error;
    }

    const { adminClient } = context;

    const [
      { data: claimRequests, error: claimError },
      { data: registrationRequests, error: registrationError },
      { data: verifiedBusinesses, error: verifiedError },
    ] = await Promise.all([
      adminClient
        .from("business_claim_requests")
        .select("*")
        .order("created_at", { ascending: false })
        .limit(100),

      adminClient
        .from("business_registration_requests")
        .select("*")
        .order("created_at", { ascending: false })
        .limit(100),

      adminClient
        .from("businesses")
        .select("id, name, slug, location, is_verified, verified_at")
        .eq("is_verified", true)
        .order("verified_at", { ascending: false })
        .limit(500),
    ]);

    if (claimError || registrationError || verifiedError) {
      console.error("Business request loading failed:", {
        claimError: claimError?.message,
        registrationError: registrationError?.message,
        verifiedError: verifiedError?.message,
      });

      return response("Unable to load business management data.", 500);
    }

    const businessIds = [
      ...new Set((claimRequests || []).map((item) => item.business_id)),
    ];

    const categoryIds = [
      ...new Set(
        (registrationRequests || []).map((item) => item.category_id)
      ),
    ];

    const [{ data: relatedBusinesses, error: relatedBusinessError }, { data: categories, error: categoryError }] =
      await Promise.all([
        businessIds.length
          ? adminClient
              .from("businesses")
              .select("id, name, slug")
              .in("id", businessIds)
          : Promise.resolve({ data: [], error: null }),

        categoryIds.length
          ? adminClient
              .from("categories")
              .select("id, name")
              .in("id", categoryIds)
          : Promise.resolve({ data: [], error: null }),
      ]);

    if (relatedBusinessError || categoryError) {
      console.error("Business request detail loading failed:", {
        relatedBusinessError: relatedBusinessError?.message,
        categoryError: categoryError?.message,
      });

      return response("Unable to load business request details.", 500);
    }

    const businessMap = new Map(
      (relatedBusinesses || []).map((business) => [
        business.id,
        business,
      ])
    );

    const categoryMap = new Map(
      (categories || []).map((category) => [
        category.id,
        category.name,
      ])
    );

    async function attachProofUrl<T extends { proof_file_path: string }>(
      item: T
    ) {
      const { data, error } = await adminClient.storage
        .from(BUCKET_NAME)
        .createSignedUrl(item.proof_file_path, SIGNED_URL_EXPIRY);

      if (error) {
        console.error("Proof document signed URL creation failed:", {
          error: error.message,
        });
      }

      return {
        ...item,
        proof_signed_url: error ? null : data.signedUrl,
      };
    }

    const enrichedClaims = await Promise.all(
      (claimRequests || []).map(async (item) => ({
        ...(await attachProofUrl(item)),
        business: businessMap.get(item.business_id) || null,
      }))
    );

    const enrichedRegistrations = await Promise.all(
      (registrationRequests || []).map(async (item) => ({
        ...(await attachProofUrl(item)),
        category_name: categoryMap.get(item.category_id) || "Unknown Category",
      }))
    );

    return NextResponse.json({
      success: true,
      claims: enrichedClaims,
      registrations: enrichedRegistrations,
      verified_businesses: verifiedBusinesses || [],
    });
  } catch (error) {
    console.error("Business Request GET API Error:", error);

    return response("Unexpected server error.", 500);
  }
}

export async function POST(request: NextRequest) {
  try {
    const context = await getAdminContext(request);

    if ("error" in context) {
      return context.error;
    }

    const { adminClient, userId } = context;

    let body: Record<string, unknown>;

    try {
      body = await request.json();
    } catch {
      return response("Invalid request body.", 400);
    }

    const requestType = body.request_type;
    const requestId = Number(body.request_id);
    const decision = body.decision;

    const adminNotes =
      typeof body.admin_notes === "string"
        ? body.admin_notes.trim()
        : "";

    if (!["claim", "registration"].includes(String(requestType))) {
      return response("Invalid business request type.", 400);
    }

    if (!Number.isSafeInteger(requestId) || requestId <= 0) {
      return response("Please provide a valid request ID.", 400);
    }

    if (!["approved", "rejected"].includes(String(decision))) {
      return response("Decision must be approved or rejected.", 400);
    }

    if (adminNotes.length > 2000) {
      return response("Admin notes cannot exceed 2000 characters.", 400);
    }

    const { data, error } = await adminClient.rpc(
      "trustnepal_review_business_request",
      {
        p_request_type: requestType,
        p_request_id: requestId,
        p_decision: decision,
        p_admin_notes: adminNotes,
        p_reviewer_id: userId,
      }
    );

    if (error) {
      console.error("Business request review failed:", {
        requestType,
        requestId,
        decision,
        reviewerId: userId,
        error: error.message,
      });

      return response(
        "Unable to process this business request. Please check the request status and server logs.",
        400
      );
    }

    return NextResponse.json({
      success: true,
      message: `Business ${requestType} request ${decision} successfully.`,
      result: data,
    });
  } catch (error) {
    console.error("Business Request Review API Error:", error);

    return response("Unexpected server error.", 500);
  }
}
