import { createClient } from "@supabase/supabase-js";
import { cacheLife } from "next/cache";

const categories = [
  "All",
  "Products",
  "Movies",
  "Hotels",
  "Restaurants",
  "Education",
  "Health",
  "Services",
  "Finance",
];

function getCategoryIcon(name: string): string {
  const value = name.toLowerCase().trim();

  if (value.includes("product")) return String.fromCodePoint(0x1F4F1);
  if (value.includes("movie") || value.includes("film")) return String.fromCodePoint(0x1F3AC);
  if (value.includes("hotel")) return String.fromCodePoint(0x1F3E8);
  if (value.includes("restaurant") || value.includes("food")) return String.fromCodePoint(0x1F37D, 0xFE0F);
  if (value.includes("education") || value.includes("school") || value.includes("college")) return String.fromCodePoint(0x1F393);
  if (value.includes("health") || value.includes("hospital")) return String.fromCodePoint(0x1F3E5);
  if (value.includes("service")) return String.fromCodePoint(0x1F3E2);
  if (value.includes("finance") || value.includes("bank")) return String.fromCodePoint(0x1F4B0);
  if (value.includes("book")) return String.fromCodePoint(0x1F4DA);
  if (value.includes("internet") || value.includes("broadband")) return String.fromCodePoint(0x1F310);

  return String.fromCodePoint(0x1F3F7, 0xFE0F);
}

export type HomeBusiness = {
  id: number;
  name: string;
  slug: string;
  category_id: number;
  description: string | null;
  location: string | null;
  website: string | null;
  author: string | null;
  director: string | null;
  release_year: number | null;
  image_url: string | null;
  logo_url: string | null;
  cover_image_url: string | null;
  is_verified: boolean;
  categoryName: string;
  averageRating: number;
  reviewCount: number;
};

export type HomeReview = {
  id: string | number;
  business_id: number;
  rating: number;
  title: string | null;
  review_text: string | null;
  created_at: string;
  user_id: string;
  full_name: string | null;
  avatar_url: string | null;
};

export type HomePageData = {
  businesses: HomeBusiness[];
  recentReviews: HomeReview[];
  databaseCategories: { name: string; icon: string }[];
  businessError: string;
};

const defaultCategories = categories.slice(1).map((name) => ({
  name,
  icon: getCategoryIcon(name),
}));

export async function getHomePageData(): Promise<HomePageData> {
  "use cache";
  cacheLife("minutes");

  try {
    const supabase = createClient(
      process.env.NEXT_PUBLIC_SUPABASE_URL!,
      process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!
    );

    const [businessResult, categoryResult, reviewResult] =
      await Promise.all([
        supabase
          .from("businesses")
          .select(
            "id, name, slug, category_id, description, location, website, author, director, release_year, image_url, logo_url, cover_image_url, is_verified"
          )
          .order("created_at", { ascending: false }),

        supabase.from("categories").select("id, name"),

        supabase
          .from("reviews")
          .select("id, business_id, user_id, rating, title, review_text, created_at")
          .eq("status", "approved")
          .order("created_at", { ascending: false }),
      ]);

    if (businessResult.error) throw businessResult.error;
    if (categoryResult.error) throw categoryResult.error;
    if (reviewResult.error) throw reviewResult.error;

    const rawBusinesses = businessResult.data ?? [];
    const rawCategories = categoryResult.data ?? [];
    const rawReviews = reviewResult.data ?? [];

    const orderedCategories = [...rawCategories].sort((a, b) => {
      const aIndex = categories.findIndex((item) => item === a.name);
      const bIndex = categories.findIndex((item) => item === b.name);

      return (
        (aIndex === -1 ? Number.MAX_SAFE_INTEGER : aIndex) -
          (bIndex === -1 ? Number.MAX_SAFE_INTEGER : bIndex) ||
        a.name.localeCompare(b.name)
      );
    });

    const databaseCategories = orderedCategories.map((category) => ({
      name: category.name,
      icon: getCategoryIcon(category.name),
    }));

    const categoryMap = new Map<number, string>();

    rawCategories.forEach((category) => {
      categoryMap.set(category.id, category.name);
    });

    const reviewUserIds = [
      ...new Set(
        rawReviews
          .map((review) => review.user_id)
          .filter(Boolean)
      ),
    ] as string[];

    const profileMap = new Map<
      string,
      { full_name: string | null; avatar_url: string | null }
    >();

    if (reviewUserIds.length > 0) {
      const profileResult = await supabase
        .from("public_profiles")
        .select("user_id, full_name, avatar_url")
        .in("user_id", reviewUserIds);

      if (!profileResult.error) {
        (profileResult.data ?? []).forEach((profile) => {
          profileMap.set(profile.user_id, {
            full_name: profile.full_name,
            avatar_url: profile.avatar_url,
          });
        });
      }
    }

    const recentReviews: HomeReview[] = rawReviews.map((review) => ({
      ...review,
      full_name: profileMap.get(review.user_id)?.full_name ?? null,
      avatar_url: profileMap.get(review.user_id)?.avatar_url ?? null,
    }));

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

    const businesses: HomeBusiness[] = rawBusinesses.map((business) => {
      const stats = reviewStats.get(business.id);

      return {
        ...business,
        categoryName: categoryMap.get(business.category_id) ?? "Other",
        averageRating:
          stats && stats.count > 0
            ? stats.total / stats.count
            : 0,
        reviewCount: stats?.count ?? 0,
      };
    });

    return {
      businesses,
      recentReviews,
      databaseCategories:
        databaseCategories.length > 0
          ? databaseCategories
          : defaultCategories,
      businessError: "",
    };
  } catch (error) {
    return {
      businesses: [],
      recentReviews: [],
      databaseCategories: defaultCategories,
      businessError:
        error instanceof Error
          ? error.message
          : "Could not load businesses.",
    };
  }
}