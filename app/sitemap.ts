import type { MetadataRoute } from "next";

const SITE_URL = "https://thetrustnepal.com";

const staticPages: MetadataRoute.Sitemap = [
  { url: SITE_URL, changeFrequency: "daily", priority: 1 },
  { url: `${SITE_URL}/contact`, changeFrequency: "monthly", priority: 0.5 },
  { url: `${SITE_URL}/disclaimer`, changeFrequency: "yearly", priority: 0.3 },
  { url: `${SITE_URL}/privacy`, changeFrequency: "yearly", priority: 0.3 },
  { url: `${SITE_URL}/terms`, changeFrequency: "yearly", priority: 0.3 },
  { url: `${SITE_URL}/review-guidelines`, changeFrequency: "monthly", priority: 0.5 },
];

type BusinessRow = {
  slug?: string | null;
  category_id?: number | null;
};

type CategoryRow = {
  id: number;
  slug?: string | null;
};

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const supabaseAnonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;

  if (!supabaseUrl || !supabaseAnonKey) {
    console.error("Sitemap: Supabase public environment variables are missing.");
    return staticPages;
  }

  try {
    const businessEndpoint = new URL("/rest/v1/businesses", supabaseUrl);
    businessEndpoint.searchParams.set("select", "slug,category_id");
    businessEndpoint.searchParams.set("order", "created_at.desc");

    const categoryEndpoint = new URL("/rest/v1/categories", supabaseUrl);
    categoryEndpoint.searchParams.set("select", "id,slug");

    const headers = {
      apikey: supabaseAnonKey,
      Authorization: `Bearer ${supabaseAnonKey}`,
    };

    const [businessResponse, categoryResponse] = await Promise.all([
      fetch(businessEndpoint.toString(), {
        headers,
        next: { revalidate: 3600 },
      }),
      fetch(categoryEndpoint.toString(), {
        headers,
        next: { revalidate: 3600 },
      }),
    ]);

    if (!businessResponse.ok || !categoryResponse.ok) {
      console.error(
        "Sitemap: Unable to fetch businesses or categories from Supabase.",
        businessResponse.status,
        categoryResponse.status
      );
      return staticPages;
    }

    const businesses =
      (await businessResponse.json()) as BusinessRow[];
    const categories =
      (await categoryResponse.json()) as CategoryRow[];

    const businessPages: MetadataRoute.Sitemap = businesses
      .filter(
        (business) =>
          typeof business.slug === "string" &&
          business.slug.trim().length > 0
      )
      .map((business) => ({
        url: `${SITE_URL}/business/${encodeURIComponent(business.slug!.trim())}`,
        changeFrequency: "weekly" as const,
        priority: 0.8,
      }));

    const populatedCategoryIds = new Set(
      businesses
        .filter(
          (business) =>
            typeof business.slug === "string" &&
            business.slug.trim().length > 0 &&
            typeof business.category_id === "number"
        )
        .map((business) => business.category_id as number)
    );

    const categoryPages: MetadataRoute.Sitemap = categories
      .filter(
        (category) =>
          populatedCategoryIds.has(category.id) &&
          typeof category.slug === "string" &&
          category.slug.trim().length > 0
      )
      .map((category) => ({
        url: `${SITE_URL}/category/${encodeURIComponent(category.slug!.trim())}`,
        changeFrequency: "weekly" as const,
        priority: 0.7,
      }));

    return [...staticPages, ...categoryPages, ...businessPages];
  } catch (error) {
    console.error("Sitemap generation failed:", error);
    return staticPages;
  }
}