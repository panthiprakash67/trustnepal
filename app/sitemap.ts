import type { MetadataRoute } from "next";

const SITE_URL = "https://thetrustnepal.com";

const staticPages: MetadataRoute.Sitemap = [
  {
    url: SITE_URL,
    changeFrequency: "daily",
    priority: 1,
  },
  {
    url: `${SITE_URL}/contact`,
    changeFrequency: "monthly",
    priority: 0.5,
  },
  {
    url: `${SITE_URL}/disclaimer`,
    changeFrequency: "yearly",
    priority: 0.3,
  },
  {
    url: `${SITE_URL}/privacy`,
    changeFrequency: "yearly",
    priority: 0.3,
  },
  {
    url: `${SITE_URL}/terms`,
    changeFrequency: "yearly",
    priority: 0.3,
  },
  {
    url: `${SITE_URL}/review-guidelines`,
    changeFrequency: "monthly",
    priority: 0.5,
  },
];

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const supabaseAnonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;

  if (!supabaseUrl || !supabaseAnonKey) {
    console.error("Sitemap: Supabase public environment variables are missing.");
    return staticPages;
  }

  try {
    const endpoint = new URL("/rest/v1/businesses", supabaseUrl);
    endpoint.searchParams.set("select", "slug");
    endpoint.searchParams.set("order", "created_at.desc");

    const response = await fetch(endpoint.toString(), {
      headers: {
        apikey: supabaseAnonKey,
        Authorization: `Bearer ${supabaseAnonKey}`,
      },
      next: {
        revalidate: 3600,
      },
    });

    if (!response.ok) {
      console.error(
        "Sitemap: Unable to fetch businesses from Supabase.",
        response.status
      );
      return staticPages;
    }

    const businesses = (await response.json()) as Array<{
      slug?: string | null;
    }>;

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

    return [...staticPages, ...businessPages];
  } catch (error) {
    console.error("Sitemap generation failed:", error);
    return staticPages;
  }
}