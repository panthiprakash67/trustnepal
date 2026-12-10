import { connection, NextRequest, NextResponse } from "next/server";
import { createClient } from "@supabase/supabase-js";

function response(message: string, status: number) {
  return NextResponse.json({ error: message }, { status });
}

export async function GET(request: NextRequest) {
  await connection();

  try {
    const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
    const anonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
    const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;

    if (!supabaseUrl || !anonKey || !serviceKey) {
      return response("Server configuration is incomplete.", 500);
    }

    const authorization = request.headers.get("authorization");
    if (!authorization?.startsWith("Bearer ")) {
      return response("Authentication required.", 401);
    }

    const accessToken = authorization.slice(7);
    const authClient = createClient(supabaseUrl, anonKey, {
      auth: { persistSession: false, autoRefreshToken: false },
    });

    const { data: authData, error: authError } =
      await authClient.auth.getUser(accessToken);

    if (authError || !authData.user) {
      return response("Invalid or expired login session.", 401);
    }

    const userClient = createClient(supabaseUrl, anonKey, {
      global: { headers: { Authorization: `Bearer ${accessToken}` } },
      auth: { persistSession: false, autoRefreshToken: false },
    });

    const { data: roles, error: roleError } = await userClient
      .from("user_roles")
      .select("role")
      .eq("user_id", authData.user.id)
      .in("role", ["super_admin", "moderator"])
      .limit(1);

    if (roleError) {
      console.error("AI moderation log role lookup failed:", roleError.message);
      return response("Unable to verify review-management permissions.", 500);
    }

    if (!roles?.length) {
      return response("Only moderators and super admins can access AI moderation logs.", 403);
    }

    const adminClient = createClient(supabaseUrl, serviceKey, {
      auth: { persistSession: false, autoRefreshToken: false },
    });

    const { data: logs, error: logsError } = await adminClient
      .from("review_ai_moderation_logs")
      .select("review_id, decision, created_at")
      .order("created_at", { ascending: false })
      .limit(1000);

    if (logsError) {
      console.error("AI moderation logs loading failed:", logsError.message);
      return response("Unable to load AI moderation logs.", 500);
    }

    return NextResponse.json({ logs: logs ?? [] });
  } catch (error) {
    console.error(
      "AI moderation logs API failed:",
      error instanceof Error ? error.message : error
    );
    return response("Unable to load AI moderation logs.", 500);
  }
}
