import type { Metadata } from "next";
import { connection } from "next/server";
import { Suspense } from "react";
import { createClient } from "@supabase/supabase-js";
import BusinessProfileClient, { type Business } from "./business-profile-client";

export const instant = false;

type PageProps = {
  params: Promise<{ slug: string }>;
};

export async function generateStaticParams() {
  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const supabaseAnonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;

  if (!supabaseUrl || !supabaseAnonKey) {
    throw new Error("Supabase public environment variables are missing.");
  }

  const supabase = createClient(supabaseUrl, supabaseAnonKey);

  const { data: businesses, error } = await supabase
    .from("businesses")
    .select("slug");

  if (error) {
    throw new Error(
      `Unable to generate business profile paths: ${error.message}`
    );
  }

  return (businesses ?? []).flatMap((business) =>
    typeof business.slug === "string" && business.slug.trim()
      ? [{ slug: business.slug.trim() }]
      : []
  );
}

async function getBusinessMetadataData(slug: string) {
  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const supabaseAnonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;

  if (!supabaseUrl || !supabaseAnonKey) {
    return { business: null, error: true };
  }

  try {
    const supabase = createClient(supabaseUrl, supabaseAnonKey);

    const { data: business, error } = await supabase
      .from("businesses")
      .select("id, name, slug, is_multi_branch, category_id, description, location, google_maps_url, latitude, longitude, website, facebook_url, instagram_url, tiktok_url, youtube_url, email, phone, author, publisher, genre, language, publication_year, isbn, director, cast_members, release_year, duration, production_company, brand, product_type, model_variant, specifications, manufacturer, warranty_expiry, price, country_of_origin, image_url, logo_url, cover_image_url, is_verified")
      .eq("slug", slug)
      .maybeSingle();

    if (error) {
      console.error("Business SEO metadata query failed:", error.message);
      return { business: null, error: true };
    }

    if (!business) {
      return { business: null, error: false };
    }

    const { data: category } = await supabase
      .from("categories")
      .select("name")
      .eq("id", business.category_id)
      .maybeSingle();

    return {
      business: {
        ...business,
        categoryName: category?.name ?? "Business",
      },
      error: false,
    };
  } catch (error) {
    console.error("Business SEO metadata failed:", error);
    return { business: null, error: true };
  }
}

export async function generateMetadata({
  params,
}: PageProps): Promise<Metadata> {
  const { slug } = await params;
  const result = await getBusinessMetadataData(slug);

  if (!result.business) {
    if (!result.error) {
      return {
        title: "Business Not Found | The Trust Nepal",
        robots: { index: false, follow: false },
      };
    }

    return {
      title: "Business Reviews & Ratings | The Trust Nepal",
      description:
        "Discover business reviews, ratings and information across Nepal with The Trust Nepal.",
    };
  }

  const business = result.business;

  const canonicalUrl =
    `https://thetrustnepal.com/business/${encodeURIComponent(business.slug)}`;

  const title =
    `${business.name} Reviews, Ratings & Information | The Trust Nepal`;

  const rawDescription =
    business.description?.trim() ||
    `Explore ${business.name} reviews, ratings and information in Nepal. ` +
      `${business.categoryName}` +
      (business.location ? ` in ${business.location}` : "") +
      ". Read customer experiences on The Trust Nepal.";

  const description =
    rawDescription.length > 160
      ? `${rawDescription.slice(0, 157).trimEnd()}...`
      : rawDescription;

  // Catalog entries use their own product, book, or movie image for social previews.
  // Other business profiles prefer their cover image, then logo.
  const categoryName = business.categoryName.toLowerCase();
  const isCatalogCategory = ["products", "books", "movies"].includes(categoryName);
  const socialImage = isCatalogCategory
    ? business.image_url || business.cover_image_url || business.logo_url
    : business.cover_image_url || business.logo_url || business.image_url;

  return {
    title,
    description,
    alternates: {
      canonical: canonicalUrl,
    },
    robots: {
      index: true,
      follow: true,
    },
    openGraph: {
      type: "website",
      locale: "en_US",
      url: canonicalUrl,
      siteName: "The Trust Nepal",
      title,
      description,
      ...(socialImage
        ? {
            images: [
              {
                url: socialImage,
                alt: business.name,
              },
            ],
          }
        : {}),
    },
    twitter: {
      card: socialImage ? "summary_large_image" : "summary",
      title,
      description,
      ...(socialImage ? { images: [socialImage] } : {}),
    },
  };
}

async function ConnectionMarker() {
  await connection();
  return null;
}

async function DynamicMarker() {
  return (
    <Suspense fallback={null}>
      <ConnectionMarker />
    </Suspense>
  );
}

export default async function BusinessProfilePage({
  params,
}: PageProps) {
  const { slug } = await params;
  const result = await getBusinessMetadataData(slug);

  const initialBusiness = result.business as Business | null;

  return (
    <>
      <BusinessProfileClient
        key={slug}
        slug={slug}
        initialBusiness={initialBusiness}
      />
      <DynamicMarker />
    </>
  );
}
