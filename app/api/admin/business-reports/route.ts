import { NextRequest, NextResponse } from "next/server";
import { createClient } from "@supabase/supabase-js";

function response(message: string, status: number) {
  return NextResponse.json({ error: message }, { status });
}

async function getAdminContext(request: NextRequest) {
  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const anonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;

  if (!supabaseUrl || !anonKey || !serviceKey) {
    return { error: response("Server configuration is incomplete.", 500) };
  }

  const authorization = request.headers.get("authorization");

  if (!authorization?.startsWith("Bearer ")) {
    return { error: response("Authentication required.", 401) };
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
    return { error: response("Invalid or expired login session.", 401) };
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

  const { data: roles, error: roleError } = await userClient
    .from("user_roles")
    .select("role")
    .eq("user_id", authData.user.id)
    .in("role", ["admin", "super_admin"])
    .limit(1);

  if (roleError) {
    console.error("Business reports role lookup failed:", roleError.message);
    return { error: response("Unable to verify Admin permissions.", 500) };
  }

  if (!roles?.length) {
    return {
      error: response("Only Admin or Super Admin can access business reports.", 403),
    };
  }

  const adminClient = createClient(supabaseUrl, serviceKey, {
    auth: {
      persistSession: false,
      autoRefreshToken: false,
    },
  });

  return {
    adminClient,
    userId: authData.user.id,
  };
}

export async function GET(request: NextRequest) {
  try {
    const context = await getAdminContext(request);

    if ("error" in context) return context.error;

    const { adminClient } = context;

    // Reporter identity is deliberately excluded from this query.
    const { data: reports, error: reportsError } = await adminClient
      .from("business_reports")
      .select(
        "id, business_id, reason, details, status, admin_notes, reviewed_at, created_at"
      )
      .order("created_at", { ascending: false })
      .limit(300);

    if (reportsError) {
      console.error("Business reports loading failed:", reportsError.message);
      return response("Unable to load business reports.", 500);
    }

    const businessIds = [
      ...new Set((reports || []).map((report) => report.business_id)),
    ];

    const { data: businesses, error: businessesError } = businessIds.length
      ? await adminClient
          .from("businesses")
          .select("id, name, slug, location")
          .in("id", businessIds)
      : { data: [], error: null };

    if (businessesError) {
      console.error("Business report business lookup failed:", businessesError.message);
      return response("Unable to load business details.", 500);
    }

    const businessMap = new Map(
      (businesses || []).map((business) => [business.id, business])
    );

    const enrichedReports = (reports || []).map((report) => ({
      ...report,
      business: businessMap.get(report.business_id) || null,
    }));

    return NextResponse.json({
      success: true,
      reports: enrichedReports,
    });
  } catch (error) {
    console.error("Business Reports GET API Error:", error);
    return response("Unexpected server error.", 500);
  }
}

export async function POST(request: NextRequest) {
  try {
    const context = await getAdminContext(request);

    if ("error" in context) return context.error;

    const { adminClient, userId } = context;

    let body: Record<string, unknown>;

    try {
      body = await request.json();
    } catch {
      return response("Invalid request body.", 400);
    }

    const reportId = Number(body.report_id);
    const status = body.status;
    const adminNotes =
      typeof body.admin_notes === "string" ? body.admin_notes.trim() : "";

    if (!Number.isSafeInteger(reportId) || reportId <= 0) {
      return response("Please provide a valid report ID.", 400);
    }

    if (!["reviewed", "resolved", "dismissed"].includes(String(status))) {
      return response("Invalid report status.", 400);
    }

    if (adminNotes.length > 2000) {
      return response("Admin notes cannot exceed 2000 characters.", 400);
    }

    const { data, error } = await adminClient
      .from("business_reports")
      .update({
        status,
        admin_notes: adminNotes || null,
        reviewed_by: userId,
        reviewed_at: new Date().toISOString(),
        updated_at: new Date().toISOString(),
      })
      .eq("id", reportId)
      .select("id, status")
      .maybeSingle();

    if (error) {
      console.error("Business report update failed:", error.message);
      return response("Unable to update this report.", 400);
    }

    if (!data) {
      return response("Report not found.", 404);
    }

    return NextResponse.json({
      success: true,
      message: `Report #${reportId} updated to ${status}.`,
    });
  } catch (error) {
    console.error("Business Reports POST API Error:", error);
    return response("Unexpected server error.", 500);
  }
}