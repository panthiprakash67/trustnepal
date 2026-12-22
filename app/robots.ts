import type { MetadataRoute } from "next";

export default function robots(): MetadataRoute.Robots {
  return {
    rules: {
      userAgent: "*",
      allow: "/",
      disallow: [
        "/admin",
        "/auth",
        "/business-dashboard",
        "/profile",
        "/business-invitation",
        "/api",
        "/test-db",
      ],
    },
    sitemap: "https://thetrustnepal.com/sitemap.xml",
    host: "https://thetrustnepal.com",
  };
}