import type { Metadata } from "next";
import HomeClient from "./components/home-client";
import ContentCopyrightNotice from "./components/content-copyright-notice";
import { getHomePageData } from "../lib/home-page-data";

export const metadata: Metadata = {
  title: "The Trust Nepal | Nepal's Trusted Review Platform",
  description:
    "Discover honest reviews, compare ratings, and make smarter decisions with The Trust Nepal - Nepal's trusted review platform.",
  alternates: {
    canonical: "/",
  },
};

export default async function HomePage() {
  const initialData = await getHomePageData();

  return (
    <>
      <HomeClient initialData={initialData} />
      <ContentCopyrightNotice />
    </>
  );
}
