import { createClient } from "@supabase/supabase-js";
import { cacheLife } from "next/cache";

export type CategoryBusiness = {
  id: number;
  name: string;
  slug: string;
  description: string | null;
  location: string | null;
  image_url: string | null;
  logo_url: string | null;
  cover_image_url: string | null;
  is_verified: boolean;
  averageRating: number;
  reviewCount: number;
};

export type CategoryPageData = {
  category: {
    id: number;
    name: string;
    slug: string;
    description: string | null;
  } | null;
  businesses: CategoryBusiness[];
  error: string | null;
};

export async function getCategoryPageData(
  slug: string
): Promise<CategoryPageData> {
  "use cache";
  cacheLife("hours");

  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const supabaseAnonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;

  if (!supabaseUrl || !supabaseAnonKey) {
    return {
      category: null,
      businesses: [],
      error: "Database configuration is unavailable.",
    };
  }

  try {
    const supabase = createClient(supabaseUrl, supabaseAnonKey);

    const { data: category, error: categoryError } = await supabase
      .from("categories")
      .select("id, name, slug, description")
      .eq("slug", slug)
      .maybeSingle();

    if (categoryError) throw categoryError;

    if (!category) {
      return { category: null, businesses: [], error: null };
    }

    const { data: rawBusinesses, error: businessError } = await supabase
      .from("businesses")
      .select(
        "id, name, slug, description, location, image_url, logo_url, cover_image_url, is_verified, created_at"
      )
      .eq("category_id", category.id)
      .order("created_at", { ascending: false });

    if (businessError) throw businessError;

    const businessList = rawBusinesses ?? [];
    const businessIds = businessList.map((business) => business.id);

    let rawReviews: { business_id: number; rating: number }[] = [];

    if (businessIds.length > 0) {
      const { data: reviews, error: reviewError } = await supabase
        .from("reviews")
        .select("business_id, rating")
        .eq("status", "approved")
        .in("business_id", businessIds);

      if (reviewError) throw reviewError;
      rawReviews = reviews ?? [];
    }

    const reviewStats = new Map<
      number,
      { total: number; count: number }
    >();

    rawReviews.forEach((review) => {
      const current = reviewStats.get(review.business_id) ?? {
        total: 0,
        count: 0,
      };

      current.total += review.rating;
      current.count += 1;
      reviewStats.set(review.business_id, current);
    });

    const businesses: CategoryBusiness[] = businessList.map((business) => {
      const stats = reviewStats.get(business.id);

      return {
        ...business,
        averageRating:
          stats && stats.count > 0 ? stats.total / stats.count : 0,
        reviewCount: stats?.count ?? 0,
      };
    });

    return {
      category,
      businesses,
      error: null,
    };
  } catch (error) {
    console.error("Category page data failed:", error);

    return {
      category: null,
      businesses: [],
      error:
        error instanceof Error
          ? error.message
          : "Unable to load this category.",
    };
  }
}