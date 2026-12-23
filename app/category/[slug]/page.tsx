import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { connection } from "next/server";
import { Suspense } from "react";
import { getCategoryPageData } from "../../../lib/category-page-data";

type PageProps = {
  params: Promise<{ slug: string }>;
};

const SITE_URL = "https://thetrustnepal.com";

export const instant = false;

function serializeJsonLd(value: unknown): string {
  return JSON.stringify(value).replace(/</g, "\\u003c");
}

function StarRating({ rating }: { rating: number }) {
  return (
    <span
      className="text-sm font-semibold text-amber-500"
      aria-label={`${rating.toFixed(1)} out of 5 stars`}
    >
      {"★".repeat(Math.max(0, Math.round(rating)))}
      {"☆".repeat(Math.max(0, 5 - Math.round(rating)))}
      <span className="ml-2 text-sm text-gray-700">
        {rating.toFixed(1)}/5
      </span>
    </span>
  );
}

export async function generateMetadata({
  params,
}: PageProps): Promise<Metadata> {
  const { slug } = await params;
  const result = await getCategoryPageData(slug);

  if (!result.category) {
    return {
      title: "Category Not Found | The Trust Nepal",
      robots: { index: false, follow: false },
    };
  }

  const category = result.category;
  const canonicalUrl =
    `${SITE_URL}/category/${encodeURIComponent(category.slug)}`;

  const title =
    `${category.name} Reviews & Ratings in Nepal | The Trust Nepal`;

  const rawDescription =
    category.description?.trim() ||
    `Explore ${category.name} businesses in Nepal. Compare customer reviews, ratings and business information on The Trust Nepal.`;

  const description =
    rawDescription.length > 160
      ? `${rawDescription.slice(0, 157).trimEnd()}...`
      : rawDescription;

  return {
    title,
    description,
    alternates: { canonical: canonicalUrl },
    robots: {
      index: !result.error && result.businesses.length > 0,
      follow: true,
    },
    openGraph: {
      type: "website",
      locale: "en_US",
      url: canonicalUrl,
      siteName: "The Trust Nepal",
      title,
      description,
    },
    twitter: {
      card: "summary",
      title,
      description,
    },
  };
}

export default async function CategoryPage({ params }: PageProps) {
  const { slug } = await params;
  const result = await getCategoryPageData(slug);

  if (!result.category && !result.error) {
    notFound();
  }

  if (result.error || !result.category) {
    return (
      <main className="mx-auto max-w-7xl px-4 py-16">
        <h1 className="text-2xl font-bold text-gray-900">
          Unable to load this category
        </h1>
        <p className="mt-3 text-gray-600">
          Please try again later.
        </p>
        <Link href="/" className="mt-6 inline-block font-semibold text-green-700">
          Return to homepage
        </Link>
      </main>
    );
  }

  const { category, businesses } = result;
  const canonicalUrl =
    `${SITE_URL}/category/${encodeURIComponent(category.slug)}`;

  const structuredData = {
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": "CollectionPage",
        "@id": `${canonicalUrl}#webpage`,
        url: canonicalUrl,
        name: `${category.name} Reviews & Ratings in Nepal`,
        description:
          category.description ||
          `Explore ${category.name} businesses in Nepal on The Trust Nepal.`,
        isPartOf: {
          "@id": `${SITE_URL}/#website`,
        },
        mainEntity: {
          "@type": "ItemList",
          itemListElement: businesses.map((business, index) => ({
            "@type": "ListItem",
            position: index + 1,
            url: `${SITE_URL}/business/${encodeURIComponent(business.slug)}`,
            name: business.name,
          })),
        },
      },
      {
        "@type": "BreadcrumbList",
        itemListElement: [
          {
            "@type": "ListItem",
            position: 1,
            name: "Home",
            item: SITE_URL,
          },
          {
            "@type": "ListItem",
            position: 2,
            name: category.name,
            item: canonicalUrl,
          },
        ],
      },
    ],
  };

  return (
    <>
      <main className="min-h-screen bg-gray-50">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{
          __html: serializeJsonLd(structuredData),
        }}
      />

      <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8">
        <nav
          aria-label="Breadcrumb"
          className="mb-6 text-sm text-gray-500"
        >
          <Link href="/" className="hover:text-green-700">
            Home
          </Link>
          <span className="mx-2">/</span>
          <span className="font-medium text-gray-800">
            {category.name}
          </span>
        </nav>

        <header className="mb-8 rounded-2xl border border-green-100 bg-white p-6 shadow-sm sm:p-8">
          <p className="text-sm font-bold uppercase tracking-wide text-green-700">
            The Trust Nepal · Business Directory
          </p>
          <h1 className="mt-2 text-3xl font-extrabold text-gray-900 sm:text-4xl">
            {category.name} Reviews & Ratings in Nepal
          </h1>
          <p className="mt-4 max-w-3xl leading-7 text-gray-600">
            {category.description ||
              `Explore ${category.name} businesses in Nepal. Read customer reviews, compare ratings and learn more before making a decision.`}
          </p>
          <p className="mt-4 text-sm font-semibold text-gray-500">
            {businesses.length} listed{" "}
            {businesses.length === 1 ? "business" : "businesses"}
          </p>
        </header>

        {businesses.length > 0 ? (
          <section aria-label={`${category.name} businesses`}>
            <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
              {businesses.map((business) => (
                <Link
                  key={business.id}
                  href={`/business/${encodeURIComponent(business.slug)}`}
                  aria-label={`View ${business.name} business profile`}
                  className="group block overflow-hidden rounded-2xl border border-gray-100 bg-white p-5 shadow-sm transition hover:-translate-y-1 hover:border-green-200 hover:shadow-lg focus:outline-none focus:ring-2 focus:ring-green-600 focus:ring-offset-2"
                >
                  <div className="relative mb-4 flex h-40 items-center justify-center overflow-hidden rounded-xl bg-gradient-to-br from-green-50 to-gray-100">
                    {business.cover_image_url ? (
                      <img
                        src={business.cover_image_url}
                        alt={`${business.name} cover`}
                        className="absolute inset-0 h-full w-full object-cover"
                      />
                    ) : business.image_url ? (
                      <img
                        src={business.image_url}
                        alt={`${business.name}`}
                        className="h-full w-full object-contain"
                      />
                    ) : business.logo_url ? (
                      <img
                        src={business.logo_url}
                        alt={`${business.name} logo`}
                        className="h-24 w-24 rounded-xl bg-white object-contain p-2"
                      />
                    ) : (
                      <span className="text-5xl" aria-hidden="true">
                        🏢
                      </span>
                    )}

                    {business.is_verified && (
                      <span
                        title="Verified Business"
                        aria-label="Verified Business"
                        className="absolute right-3 top-3 rounded-full bg-white p-1 text-green-600 shadow"
                      >
                        ✓
                      </span>
                    )}
                  </div>

                  <h2 className="text-lg font-extrabold text-gray-900 group-hover:text-green-700">
                    {business.name}
                  </h2>

                  {business.location && (
                    <p className="mt-2 text-sm text-gray-500">
                      📍 {business.location}
                    </p>
                  )}

                  {business.description && (
                    <p className="mt-3 overflow-hidden text-sm leading-6 text-gray-500 [display:-webkit-box] [-webkit-box-orient:vertical] [-webkit-line-clamp:4]">
                      {business.description}
                    </p>
                  )}

                  <div className="mt-5 flex items-center justify-between border-t border-gray-100 pt-4">
                    <div>
                      {business.reviewCount > 0 ? (
                        <>
                          <StarRating rating={business.averageRating} />
                          <p className="mt-1 text-xs text-gray-400">
                            {business.reviewCount} approved{" "}
                            {business.reviewCount === 1 ? "review" : "reviews"}
                          </p>
                        </>
                      ) : (
                        <p className="text-sm font-semibold text-gray-500">
                          No reviews yet
                        </p>
                      )}
                    </div>
                    <span className="rounded-full bg-green-50 px-3 py-2 text-xs font-bold text-green-800">
                      View Profile →
                    </span>
                  </div>
                </Link>
              ))}
            </div>
          </section>
        ) : (
          <section className="rounded-2xl border border-gray-200 bg-white p-8 text-center">
            <h2 className="text-xl font-bold text-gray-800">
              No businesses listed yet
            </h2>
            <p className="mt-2 text-gray-600">
              Businesses in this category will appear here when they are listed.
            </p>
            <Link
              href="/"
              className="mt-5 inline-block font-semibold text-green-700 hover:text-green-800"
            >
              Explore all businesses →
            </Link>
          </section>
        )}
      </div>
      </main>
      <DynamicMarker />
    </>
  );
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