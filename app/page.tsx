"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import Image from "next/image";
import { BadgeCheck } from "lucide-react";
import { supabase } from "../lib/supabase";
import { useLanguage } from "./components/language-provider";
import LanguageSwitcher from "./components/language-switcher";

const categories = [
  { name: "All", icon: String.fromCodePoint(0x2728) },
  { name: "Products", icon: String.fromCodePoint(0x1F4F1) },
  { name: "Movies", icon: String.fromCodePoint(0x1F3AC) },
  { name: "Hotels", icon: String.fromCodePoint(0x1F3E8) },
  { name: "Restaurants", icon: String.fromCodePoint(0x1F37D, 0xFE0F) },
  { name: "Education", icon: String.fromCodePoint(0x1F393) },
  { name: "Health", icon: String.fromCodePoint(0x1F3E5) },
  { name: "Services", icon: String.fromCodePoint(0x1F3E2) },
  { name: "Finance", icon: String.fromCodePoint(0x1F4B0) },
];

type Business = {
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

const categoryIcons: Record<string, string> = {
  Products: String.fromCodePoint(0x1F4F1),
  Movies: String.fromCodePoint(0x1F3AC),
  Hotels: String.fromCodePoint(0x1F3E8),
  Restaurants: String.fromCodePoint(0x1F37D, 0xFE0F),
  Education: String.fromCodePoint(0x1F393),
  Health: String.fromCodePoint(0x1F3E5),
  Services: String.fromCodePoint(0x1F3E2),
  Finance: String.fromCodePoint(0x1F4B0),
};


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
const translations = {
  en: {
    tagline: "NEPAL'S REVIEW PLATFORM",
    navCategories: "Categories",
    navBusinesses: "Businesses",
    navAbout: "About Us",
    loading: "Loading...",
    logout: "Logout",
    pleaseWait: "Please wait...",
    login: "Log in",
    join: "Join Us",
    madeForNepal: "Made for Nepal, Powered by People",
    heroFirst: "Find What Nepal",
    heroSecond: "Really Thinks.",
    heroDescription:
      "Discover honest reviews, compare ratings and share your experiences. Make smarter decisions with The Trust Nepal.",
    searchPlaceholder: "Search businesses, products, hotels...",
    search: "Search",
    popular: "Popular searches:",
    stats: ["Built for Nepal", "Honest Reviews", "Our Community", "Better Decisions"],
    explore: "Explore The Trust Nepal",
    allCategories: "Explore Categories",
    categoryDescription: "Everything you want to know, all in one place.",
    discover: "Discover & Compare",
    exploreBusinesses: "Explore Businesses",
    businessDescription: "Discover businesses listed on The Trust Nepal.",
    clearFilters: "Clear Filters",
    loadingBusinesses: "Loading businesses...",
    couldNotLoad: "Could not load businesses.",
    tryAgain: "Try Again",
    noReviews: "No approved reviews yet",
    approvedReviews: "approved reviews",
    locationMissing: "Location not provided",
    noDescription: "No description available yet.",
    viewProfile: "View Profile",
    noBusinesses: "No businesses found",
    tryAnother: "Try another search or select a different category.",
    showAll: "Show All Businesses",
    callTitle: "Your Experience Matters.",
    callDescription:
      "Help other people make better decisions. Share your honest experiences and become part of Nepal's trusted review community.",
    exploreTrust: "Explore The Trust Nepal",
    joinToday: "Join The Trust Nepal Today",
    about: "About",
    aboutDescription:
      "The Trust Nepal is a platform designed to bring Nepal's consumers together. Our vision is to make honest reviews and transparent ratings accessible to everyone in Nepal.",
    discoverRate: "Discover. Rate. Review. Trust.",
    aboutTagline:
      "A better Nepal starts with informed decisions and honest experiences.",
    proudly: "Proudly made for Nepal.",
    footerTagline: "Nepal's Trusted Review Platform.",
    disclaimer: "Disclaimer",
    copyright: "All rights reserved.",
    categories: [
      "All Categories",
      "Products",
      "Movies",
      "Hotels",
      "Restaurants",
      "Education",
      "Health",
      "Services",
      "Finance",
    ],
  },
  ne: {
    tagline: "नेपालको समीक्षा मञ्च",
    navCategories: "श्रेणीहरू",
    navBusinesses: "व्यवसायहरू",
    navAbout: "हाम्रोबारे",
    loading: "लोड हुँदैछ...",
    logout: "लगआउट",
    pleaseWait: "कृपया पर्खनुहोस्...",
    login: "लगइन",
    join: "सामेल हुनुहोस्",
    madeForNepal: "नेपालका लागि, नेपालीहरूद्वारा",
    heroFirst: "नेपालका कुरा",
    heroSecond: "वास्तवमै जान्नुहोस्।",
    heroDescription: "वास्तविक समीक्षा पढ्नुहोस्, रेटिङ तुलना गर्नुहोस् र आफ्ना अनुभव साझा गर्नुहोस्। The Trust Nepal मार्फत सही निर्णय लिनुहोस्।",
    searchPlaceholder: "व्यवसाय, उत्पादन, होटल खोज्नुहोस्...",
    search: "खोज्नुहोस्",
    popular: "लोकप्रिय खोजी:",
    stats: ["नेपालका लागि निर्मित", "वास्तविक समीक्षा", "हाम्रो समुदाय", "सही निर्णय"],
    explore: "The Trust Nepal हेर्नुहोस्",
    allCategories: "श्रेणीहरू हेर्नुहोस्",
    categoryDescription: "तपाईंलाई चाहिने सबै जानकारी एकै ठाउँमा।",
    discover: "खोज्नुहोस् र तुलना गर्नुहोस्",
    exploreBusinesses: "व्यवसायहरू हेर्नुहोस्",
    businessDescription: "The Trust Nepal मा सूचीकृत व्यवसायहरू पत्ता लगाउनुहोस्।",
    clearFilters: "फिल्टर हटाउनुहोस्",
    loadingBusinesses: "व्यवसायहरू लोड हुँदैछन्...",
    couldNotLoad: "व्यवसायहरू लोड गर्न सकिएन।",
    tryAgain: "पुनः प्रयास गर्नुहोस्",
    noReviews: "अहिलेसम्म स्वीकृत समीक्षा छैन",
    approvedReviews: "स्वीकृत समीक्षा",
    locationMissing: "स्थान उपलब्ध छैन",
    noDescription: "विवरण उपलब्ध छैन।",
    viewProfile: "प्रोफाइल हेर्नुहोस्",
    noBusinesses: "कुनै व्यवसाय भेटिएन",
    tryAnother: "अर्को शब्द खोज्नुहोस् वा फरक श्रेणी छान्नुहोस्।",
    showAll: "सबै व्यवसाय देखाउनुहोस्",
    callTitle: "तपाईंको अनुभव महत्वपूर्ण छ।",
    callDescription: "अरूलाई राम्रो निर्णय लिन सहयोग गर्नुहोस्। आफ्ना वास्तविक अनुभव साझा गर्नुहोस् र नेपालको विश्वसनीय समीक्षा समुदायको हिस्सा बन्नुहोस्।",
    exploreTrust: "The Trust Nepal हेर्नुहोस्",
    joinToday: "आजै The Trust Nepal मा सामेल हुनुहोस्",
    about: "हाम्रोबारे",
    aboutDescription: "The Trust Nepal नेपाली उपभोक्ताहरूलाई जोड्ने उद्देश्यले बनाइएको मञ्च हो। हाम्रो लक्ष्य नेपालका सबै मानिसलाई वास्तविक समीक्षा र पारदर्शी रेटिङ उपलब्ध गराउनु हो।",
    discoverRate: "खोज्नुहोस्। मूल्याङ्कन गर्नुहोस्। समीक्षा गर्नुहोस्। विश्वास गर्नुहोस्।",
    aboutTagline: "जानकारीमा आधारित निर्णय र वास्तविक अनुभवबाट राम्रो नेपाल निर्माण हुन्छ।",
    proudly: "नेपालका लागि गर्वका साथ निर्मित।",
    footerTagline: "नेपालको विश्वसनीय समीक्षा मञ्च।",
    disclaimer: "अस्वीकरण",
    copyright: "सर्वाधिकार सुरक्षित।",
    categories: [
      "सबै श्रेणी",
      "उत्पादन",
      "चलचित्र",
      "होटल",
      "रेस्टुरेन्ट",
      "शिक्षा",
      "स्वास्थ्य",
      "सेवाहरू",
      "वित्त",
    ],
  },
};

function StarRating({ rating }: { rating: number }) {
  const safeRating = Math.max(0, Math.min(5, rating));

  const starColor =
    safeRating >= 4.5 ? "#00A878" :
    safeRating >= 3.5 ? "#73B85A" :
    safeRating >= 2.5 ? "#E8B43A" :
    safeRating >= 1.5 ? "#E98236" :
    "#D94B4B";

  return (
    <div className="flex items-center gap-1.5">
      <div className="flex items-center gap-0.5">
        {[1, 2, 3, 4, 5].map((star) => {
          const fill = Math.max(0, Math.min(100, (safeRating - star + 1) * 100));

          return (
            <span
              key={star}
              className="relative flex h-[18px] w-[18px] items-center justify-center overflow-hidden rounded-[2px] bg-gray-200"
            >
              <span className="absolute inset-0 flex items-center justify-center text-[14px] text-white">
                {String.fromCodePoint(0x2605)}
              </span>
              <span
                className="absolute inset-y-0 left-0 flex items-center justify-center overflow-hidden"
                style={{ width: `${fill}%`, backgroundColor: starColor }}
              >
                <span className="flex h-full w-[18px] shrink-0 items-center justify-center text-[14px] text-white">
                  {String.fromCodePoint(0x2605)}
                </span>
              </span>
            </span>
          );
        })}
      </div>
      <span className="text-sm font-bold text-gray-800">
        {safeRating.toFixed(1)}
      </span>
    </div>
  );
}
export default function Home() {
  const { language } = useLanguage();
  const ne = language === "ne";
  const t = translations[language];

  const [search, setSearch] = useState("");
  const [showStickySearch, setShowStickySearch] = useState(false);
  const [activeCategory, setActiveCategory] = useState("All");
  const [sortBy, setSortBy] = useState<"newest" | "highest" | "most">("newest");
  const [visibleCount, setVisibleCount] = useState(15);

  const [businesses, setBusinesses] = useState<Business[]>([]);
  const [recentReviews, setRecentReviews] = useState<
    {
      id: string | number;
      business_id: number;
      rating: number;
      title: string | null;
      review_text: string | null;
      created_at: string;
      user_id: string;
      full_name: string | null;
      avatar_url: string | null;
    }[]
  >([]);
  const [databaseCategories, setDatabaseCategories] = useState<
    { name: string; icon: string }[]
  >(categories.slice(1));
  const [businessLoading, setBusinessLoading] = useState(true);
  const [businessError, setBusinessError] = useState("");

  const [userEmail, setUserEmail] = useState<string | null>(null);
  const [userDisplayName, setUserDisplayName] = useState<string | null>(null);
  const [userId, setUserId] = useState<string | null>(null);
  const [hasBusinessAccess, setHasBusinessAccess] = useState(false);
  const [authLoading, setAuthLoading] = useState(true);
  const [logoutLoading, setLogoutLoading] = useState(false);
  const accountDropdownRef = useRef<HTMLDetailsElement>(null);

  useEffect(() => {
    function handleOutsideClick(event: PointerEvent) {
      const dropdown = accountDropdownRef.current;

      if (
        dropdown?.open &&
        event.target instanceof Node &&
        !dropdown.contains(event.target)
      ) {
        dropdown.open = false;
      }
    }

    function handleEscape(event: KeyboardEvent) {
      if (event.key === "Escape" && accountDropdownRef.current?.open) {
        accountDropdownRef.current.open = false;
      }
    }

    document.addEventListener("pointerdown", handleOutsideClick);
    document.addEventListener("keydown", handleEscape);

    return () => {
      document.removeEventListener("pointerdown", handleOutsideClick);
      document.removeEventListener("keydown", handleEscape);
    };
  }, []);

  useEffect(() => {
    const updateStickySearch = () => {
      const heroSearch = document.getElementById("hero-search");
      if (!heroSearch) return;

      setShowStickySearch(
        heroSearch.getBoundingClientRect().bottom <= 80
      );
    };

    window.addEventListener("scroll", updateStickySearch, {
      passive: true,
    });

    updateStickySearch();

    return () => {
      window.removeEventListener("scroll", updateStickySearch);
    };
  }, []);

  useEffect(() => {
    async function loadBusinesses() {
      setBusinessLoading(true);
      setBusinessError("");

      try {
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

        const orderedCategories = [...(categoryResult.data ?? [])].sort(
          (a, b) => {
            const aIndex = categories.findIndex((item) => item.name === a.name);
            const bIndex = categories.findIndex((item) => item.name === b.name);

            return (
              (aIndex === -1 ? Number.MAX_SAFE_INTEGER : aIndex) -
                (bIndex === -1 ? Number.MAX_SAFE_INTEGER : bIndex) ||
              a.name.localeCompare(b.name)
            );
          }
        );

        setDatabaseCategories(
          orderedCategories.map((category) => ({
            name: category.name,
            icon: getCategoryIcon(category.name),
          }))
        );

        const categoryMap = new Map<number, string>();

        (categoryResult.data ?? []).forEach((category) => {
          categoryMap.set(category.id, category.name);
        });

        const reviewUserIds = [
          ...new Set(
            (reviewResult.data ?? [])
              .map((review) => review.user_id)
              .filter(Boolean)
          ),
        ];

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

        setRecentReviews(
          (reviewResult.data ?? []).map((review) => ({
            ...review,
            full_name: profileMap.get(review.user_id)?.full_name ?? null,
            avatar_url: profileMap.get(review.user_id)?.avatar_url ?? null,
          }))
        );

        const reviewStats = new Map<
          number,
          { total: number; count: number }
        >();

        (reviewResult.data ?? []).forEach((review) => {
          const current = reviewStats.get(review.business_id) ?? {
            total: 0,
            count: 0,
          };

          current.total += review.rating;
          current.count += 1;
          reviewStats.set(review.business_id, current);
        });

        const formattedBusinesses: Business[] = (
          businessResult.data ?? []
        ).map((business) => {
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

        setBusinesses(formattedBusinesses);
      } catch (err) {
        setBusinessError(
          err instanceof Error ? err.message : "Could not load businesses."
        );
      } finally {
        setBusinessLoading(false);
      }
    }

    loadBusinesses();
  }, []);

  useEffect(() => {
    async function checkUser() {
      const { data, error } = await supabase.auth.getSession();

      if (!error) {
        setUserEmail(data.session?.user.email ?? null);
        setUserId(data.session?.user.id ?? null);
      }

      setAuthLoading(false);
    }

    checkUser();

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((_event, session) => {
      setUserEmail(session?.user.email ?? null);
      setUserId(session?.user.id ?? null);
      setAuthLoading(false);
    });

    return () => subscription.unsubscribe();
  }, []);

  useEffect(() => {
    let active = true;

    async function loadUserDisplayName() {
      if (!userId) {
        setUserDisplayName(null);
        return;
      }

      const { data, error } = await supabase
        .from("profiles")
        .select("first_name, last_name, full_name")
        .eq("user_id", userId)
        .maybeSingle();

      if (!active) return;

      if (error || !data) {
        setUserDisplayName(null);
        return;
      }

      const fullName = data.full_name?.trim();
      const firstName = data.first_name?.trim() ?? "";
      const lastName = data.last_name?.trim() ?? "";
      const combinedName = [firstName, lastName].filter(Boolean).join(" ");

      setUserDisplayName(fullName || combinedName || null);
    }

    loadUserDisplayName();

    return () => {
      active = false;
    };
  }, [userId]);

  useEffect(() => {
    let active = true;

    async function checkBusinessAccess() {
      if (!userId) {
        setHasBusinessAccess(false);
        return;
      }

      const { data, error } = await supabase
        .from("business_memberships")
        .select("id")
        .eq("user_id", userId)
        .eq("is_active", true)
        .limit(1);

      if (active) {
        setHasBusinessAccess(!error && (data?.length ?? 0) > 0);
      }
    }

    checkBusinessAccess();

    return () => {
      active = false;
    };
  }, [userId]);

  async function handleLogout() {
    setLogoutLoading(true);

    try {
      const { error } = await supabase.auth.signOut();

      if (error) {
        alert(error.message);
      } else {
        setUserEmail(null);
        setUserId(null);
        setHasBusinessAccess(false);
      }
    } finally {
      setLogoutLoading(false);
    }
  }

  const filteredBusinesses = useMemo(() => {
    return businesses.filter((item) => {
      const matchesCategory =
        activeCategory === "All" ||
        item.categoryName === activeCategory;

      const searchText =
        `${item.name} ${item.categoryName} ${item.location ?? ""} ${item.description ?? ""}`.toLowerCase();

      const matchesSearch = searchText.includes(
        search.toLowerCase().trim()
      );

      return matchesCategory && matchesSearch;
    });
  }, [businesses, search, activeCategory]);

  const filteredRecentReviews = useMemo(() => {
    const businessById = new Map<number, Business>();

    businesses.forEach((business) => {
      businessById.set(business.id, business);
    });

    return recentReviews
      .filter((review) => {
        const reviewedBusiness = businessById.get(review.business_id);

        if (!reviewedBusiness) return false;

        return (
          activeCategory === "All" ||
          reviewedBusiness.categoryName === activeCategory
        );
      })
      .slice(0, 12);
  }, [recentReviews, businesses, activeCategory]);

  useEffect(() => {
    setVisibleCount(15);
  }, [search, activeCategory, sortBy]);

  const sortedBusinesses = useMemo(() => {
    const result = [...filteredBusinesses];

    if (sortBy === "highest") {
      result.sort(
        (a, b) =>
          b.averageRating - a.averageRating ||
          b.reviewCount - a.reviewCount
      );
    } else if (sortBy === "most") {
      result.sort(
        (a, b) =>
          b.reviewCount - a.reviewCount ||
          b.averageRating - a.averageRating
      );
    }

    return result;
  }, [filteredBusinesses, sortBy]);

  const visibleBusinesses = sortedBusinesses.slice(0, visibleCount);

  const allCategories = [categories[0], ...databaseCategories];

  const categoryLabel = (name: string) => {
    const index = categories.findIndex((item) => item.name === name);
    return index >= 0 ? t.categories[index] : name;
  };

  function scrollToBusinesses() {
    document.getElementById("trending")?.scrollIntoView({
      behavior: "smooth",
      block: "start",
    });
  }

  return (
    <main className="min-h-screen bg-white text-gray-900">
      {/* HEADER */}
      <header className="sticky top-0 z-50 border-b border-gray-100 bg-white/95 backdrop-blur">
        <div className={`mx-auto flex max-w-7xl items-center justify-between gap-3 px-5 ${showStickySearch ? "py-2" : "py-4"} md:py-4`}>
          <Link href="/" onClick={() => window.scrollTo({ top: 0, behavior: "smooth" })} className={`flex shrink-0 items-center ${showStickySearch ? "gap-1.5" : "gap-2"} md:gap-2`}>
            <div className={`flex items-center justify-center rounded-xl bg-green-700 ${showStickySearch ? "h-8 w-8" : "h-10 w-10"} md:h-10 md:w-10`}>
              <Image
                src="/the-trust-nepal-logo.svg"
                alt="The Trust Nepal"
                width={40}
                height={40}
                priority
                className="h-full w-full rounded-xl object-contain"
              />
            </div>

            <div>
              <h1 className={`font-extrabold tracking-tight ${showStickySearch ? "text-xl" : "text-2xl"} md:text-2xl`}>
                The Trust <span className="text-green-700">Nepal</span>
              </h1>
              <p className={`text-[10px] font-semibold tracking-widest text-gray-400 ${showStickySearch ? "hidden md:block" : ""}`}>
                {t.tagline}
              </p>
            </div>
          </Link>

          <nav className="hidden min-w-0 flex-1 items-center justify-center md:flex">
            {showStickySearch ? (
              <div className="flex w-full max-w-xl items-center gap-2 rounded-xl border border-gray-200 bg-white p-1 shadow-sm">
                <div className="flex min-w-0 flex-1 items-center gap-2 px-3">
                  <input
                    type="text"
                    value={search}
                    onChange={(e) => setSearch(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === "Enter") {
                        e.preventDefault();
                        scrollToBusinesses();
                      }
                    }}
                    placeholder={t.searchPlaceholder}
                    className="h-10 w-full min-w-0 bg-transparent text-sm text-gray-800 outline-none placeholder:text-gray-400"
                  />
                </div>
                <button
                  type="button"
                  onClick={scrollToBusinesses}
                  className="shrink-0 rounded-lg bg-green-700 px-5 py-2.5 text-sm font-bold text-white transition hover:bg-green-800"
                >
                  {t.search}
                </button>
              </div>
            ) : (
              <div className="flex items-center gap-8 text-sm font-semibold text-gray-600">
                <a href="#categories" className="hover:text-green-700">
                  {t.navCategories}
                </a>
                <a href="#trending" className="hover:text-green-700">
                  {t.navBusinesses}
                </a>
                <a href="#about" className="hover:text-green-700">
                  {t.navAbout}
                </a>
              </div>
            )}
          </nav>

          <div className="flex items-center gap-2">
            <div className={showStickySearch ? "scale-90 md:scale-100" : ""}><LanguageSwitcher /></div>

            {authLoading ? (
              <span className="text-sm text-gray-400">{t.loading}</span>
            ) : userEmail ? (
              <details ref={accountDropdownRef} className="group relative">
                <summary className="flex cursor-pointer list-none items-center gap-2 rounded-full border border-green-200 bg-white px-3 py-2 text-sm font-semibold text-gray-700 shadow-sm hover:bg-green-50">
                  <span className="hidden max-w-36 truncate sm:block">
                    {userDisplayName || userEmail}
                  </span>
                  <span className="sm:hidden">My Account</span>
                  <span className="text-xs text-green-700">▼</span>
                </summary>

                <div className="absolute right-0 top-full z-50 mt-2 w-56 rounded-xl border border-gray-200 bg-white p-2 shadow-xl">
                  <Link
                    href="/profile"
                    className="block rounded-lg px-4 py-3 text-sm font-semibold text-gray-800 hover:bg-green-50 hover:text-green-700"
                  >
                    My Details
                  </Link>

                  {hasBusinessAccess && (
                    <Link
                      href="/business-dashboard"
                      className="block rounded-lg px-4 py-3 text-sm font-semibold text-gray-800 hover:bg-green-50 hover:text-green-700"
                    >
                      Business Dashboard
                    </Link>
                  )}

                  <Link
                    href="/auth?mode=business"
                    className="block rounded-lg px-4 py-3 text-sm font-semibold text-gray-800 hover:bg-green-50 hover:text-green-700"
                  >
                    Register / Claim Business
                  </Link>

                  <div className="my-1 border-t border-gray-100" />

                  <button
                    type="button"
                    onClick={handleLogout}
                    disabled={logoutLoading}
                    className="block w-full rounded-lg px-4 py-3 text-left text-sm font-bold text-red-600 hover:bg-red-50 disabled:opacity-50"
                  >
                    {logoutLoading ? t.pleaseWait : t.logout}
                  </button>
                </div>
              </details>
            ) : (
              <>
                <Link
                  href="/auth"
                  className="hidden rounded-full px-4 py-2 text-sm font-bold text-gray-700 hover:bg-gray-100 sm:block"
                >
                  {t.login}
                </Link>

                <Link
                  href="/auth"
                  className={`rounded-full bg-green-700 font-bold text-white shadow-sm hover:bg-green-800 ${showStickySearch ? "px-3 py-1.5 text-xs" : "px-5 py-2.5 text-sm"} md:px-5 md:py-2.5 md:text-sm`}
                >
                  {t.join}
                </Link>
              </>
            )}
          </div>
        </div>
        {showStickySearch && (
          <div className="border-t border-gray-100 px-4 pb-2 pt-2 md:hidden">
            <div className="flex items-center gap-2 rounded-lg border border-gray-200 bg-white p-1 shadow-sm">
              <div className="flex min-w-0 flex-1 items-center px-2">
                <input
                  type="text"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === "Enter") {
                      e.preventDefault();
                      scrollToBusinesses();
                    }
                  }}
                  placeholder={t.searchPlaceholder}
                  className="h-9 w-full min-w-0 bg-transparent text-sm text-gray-800 outline-none placeholder:text-gray-400"
                />
              </div>
              <button
                type="button"
                onClick={scrollToBusinesses}
                className="shrink-0 rounded-md bg-green-700 px-3 py-2 text-xs font-bold text-white"
              >
                {t.search}
              </button>
            </div>
          </div>
        )}
      </header>


      {/* HERO */}
      <section className="relative overflow-hidden bg-[#f0f8f2]">
        <div className="pointer-events-none absolute -right-20 -top-24 h-80 w-80 rounded-full bg-green-200/40 blur-3xl" />
        <div className="pointer-events-none absolute -bottom-32 -left-20 h-80 w-80 rounded-full bg-emerald-200/40 blur-3xl" />

        <div className="relative mx-auto max-w-7xl px-5 py-10 text-center md:py-14">
          <div className="mb-4 inline-flex items-center gap-2 rounded-full border border-green-200 bg-white px-4 py-2 text-xs font-bold text-green-800 shadow-sm">
            {String.fromCodePoint(0x1F1F3, 0x1F1F5)} {t.madeForNepal}
          </div>

          <h2 className="mx-auto max-w-full whitespace-nowrap text-2xl font-black leading-tight tracking-tight text-gray-900 sm:text-3xl md:text-5xl lg:text-6xl">
            {t.heroFirst}{" "}
            <span className="text-green-700">{t.heroSecond}</span>
          </h2>

          <p className="mx-auto mt-3 max-w-2xl text-base leading-7 text-gray-600 md:text-lg">
            {t.heroDescription}
          </p>

          <div id="hero-search" className="mx-auto mt-6 flex max-w-2xl flex-col gap-2 rounded-2xl bg-white p-2 shadow-xl shadow-green-900/10 sm:flex-row sm:items-center">
            <div className="flex flex-1 items-center gap-3 px-4">
              <span className="text-xl">{String.fromCodePoint(0x1F50D)}</span>
              <input
                type="text"
                value={search}
                onChange={(e) => {
                  setSearch(e.target.value);
                }}
                onKeyDown={(e) => {
                  if (e.key === "Enter") {
                    e.preventDefault();
                    scrollToBusinesses();
                  }
                }}
                placeholder={t.searchPlaceholder}
                className="h-12 w-full bg-transparent text-sm text-gray-800 outline-none placeholder:text-gray-400"
              />
            </div>

            <button
              onClick={scrollToBusinesses}
              className="rounded-xl bg-green-700 px-8 py-4 font-bold text-white transition hover:bg-green-800"
            >
              {t.search}
            </button>
          </div>

          <p className="mt-3 text-sm text-gray-500">
            {t.popular}{" "}
            {["Hotels", "Movies", "Products", "Restaurants"].map(
              (item, index) => (
                <button
                  key={item}
                  onClick={() => {
                    setSearch(item);
                    scrollToBusinesses();
                  }}
                  className="mx-1 font-semibold text-green-800 hover:underline"
                >
                  {ne ? ({ Hotels: "होटल", Movies: "चलचित्र", Products: "उत्पादन", Restaurants: "रेस्टुरेन्ट" }[item])
                    : item}
                  {index !== 3 ? "," : ""}
                </button>
              )
            )}
          </p>
        </div>
      </section>

      {/* STATS */}
      <section className="border-b border-green-100 bg-[#f0f8f2]">
        <div className="mx-auto grid max-w-5xl grid-cols-2 gap-4 px-5 py-5 text-center md:grid-cols-4">
          {[
            [String.fromCodePoint(0x1F1F3, 0x1F1F5), t.stats[0]],
            [String.fromCodePoint(0x1F31F), t.stats[1]],
            [String.fromCodePoint(0x1F465), t.stats[2]],
            [String.fromCodePoint(0x1F4A1), t.stats[3]],
          ].map(([icon, title]) => (
            <div key={title}>
              <div className="text-xl">{icon}</div>
              <p className="mt-1 text-sm font-bold text-gray-700">{title}</p>
            </div>
          ))}
        </div>
      </section>

      {/* CATEGORIES + RECENT REVIEWS */}
      <section id="categories" className="bg-[#f3faf5] pt-10 pb-10 sm:pt-12 sm:pb-12 md:pt-28 md:pb-20">
        <div className="mx-auto grid w-full min-w-0 max-w-7xl grid-cols-1 gap-4 px-4 sm:gap-6 sm:px-5 lg:grid-cols-2 lg:items-stretch lg:gap-8">

          {/* EXPLORE CATEGORIES */}
          <div className="w-full min-w-0 rounded-3xl border border-green-100 bg-white p-4 shadow-sm sm:p-5 md:p-6">
            <div className="mb-6">
              <p className="text-sm font-bold uppercase tracking-widest text-green-700">
                {t.explore}
              </p>
              <h2 className="mt-2 text-2xl font-black tracking-tight sm:text-3xl md:text-4xl">
                {t.allCategories}
              </h2>
              <p className="mt-2 text-sm text-gray-500">{t.categoryDescription}</p>
            </div>

            <div className="grid min-w-0 grid-cols-2 gap-2 sm:grid-cols-3 sm:gap-3 lg:grid-cols-4">
              {allCategories.map((item) => (
                <button
                  key={item.name}
                  onClick={() => {
                    setActiveCategory(item.name);
                    setSearch("");
                    scrollToBusinesses();
                  }}
                  className={`group rounded-xl border p-2 text-center transition hover:-translate-y-0.5 hover:border-green-300 hover:bg-green-50 hover:shadow-sm sm:p-3 ${
                    activeCategory === item.name
                      ? "border-green-500 bg-green-50"
                      : "border-gray-100 bg-white"
                  }`}
                >
                  <div className="mx-auto flex h-11 w-11 items-center justify-center rounded-xl bg-green-50 text-2xl transition group-hover:bg-green-100">
                    {item.name === "All" ? (
                      <svg
                        viewBox="0 0 24 24"
                        className="h-6 w-6 text-green-700"
                        fill="currentColor"
                        aria-hidden="true"
                      >
                        <rect x="3" y="3" width="7" height="7" rx="1.5" />
                        <rect x="14" y="3" width="7" height="7" rx="1.5" />
                        <rect x="3" y="14" width="7" height="7" rx="1.5" />
                        <rect x="14" y="14" width="7" height="7" rx="1.5" />
                      </svg>
                    ) : (
                      item.icon
                    )}
                  </div>
                  <p className="mt-2 text-xs font-bold leading-5 text-gray-800">
                    {categoryLabel(item.name)}
                  </p>
                </button>
              ))}
            </div>
          </div>

          {/* RECENT REVIEWS */}
          <div className="w-full min-w-0 rounded-3xl border border-green-100 bg-white p-4 shadow-sm sm:p-5 md:p-6">
            <div className="mb-6">
              <p className="text-sm font-bold uppercase tracking-widest text-green-700">
                {ne ? "समुदायका अनुभवहरू" : "Community Experiences"}
              </p>
              <h2 className="mt-2 text-2xl font-black tracking-tight sm:text-3xl md:text-4xl">
                {ne ? "हालैका समीक्षाहरू" : "Recent Reviews"}
              </h2>
              <p className="mt-2 text-sm text-gray-500">
                {ne
                  ? "व्यवसायहरूका वास्तविक अनुभव र मूल्याङ्कन।"
                  : "Real experiences and ratings from people."}
              </p>
            </div>

            <div className="h-[360px] min-w-0 max-w-full overflow-x-hidden overflow-y-auto overscroll-contain rounded-2xl border border-gray-100 bg-gray-50/80 p-2 shadow-inner sm:h-[420px] sm:p-3">
              {businessLoading ? (
                <div className="flex h-full items-center justify-center text-sm text-gray-500">
                  {t.loading}
                </div>
              ) : filteredRecentReviews.length === 0 ? (
                <div className="flex h-full items-center justify-center text-center text-sm text-gray-500">
                  {t.noReviews}
                </div>
              ) : (
                <div className="space-y-3">
                  {filteredRecentReviews.map((review) => {
                    const reviewedBusiness = businesses.find(
                      (business) => business.id === review.business_id
                    );

                    if (!reviewedBusiness) return null;

                    return (
                      <Link
                        key={review.id}
                        href={`/business/${encodeURIComponent(reviewedBusiness.slug)}`}
                        className={`block w-full min-w-0 break-words rounded-xl border border-gray-100 p-4 transition hover:border-green-200 hover:shadow-sm sm:p-5 ${(filteredRecentReviews.indexOf(review) % 2 === 0) ? "bg-[#F0F8F2]" : "bg-[#F3F6FA]"}`}
                      >
                        <div className="flex flex-wrap items-center justify-between gap-3">
                          <div className="flex min-w-0 items-center gap-3">
                            {review.avatar_url ? (
                              <img
                                src={review.avatar_url}
                                alt={review.full_name || "Reviewer"}
                                className="h-11 w-11 shrink-0 rounded-full border border-gray-200 object-cover"
                              />
                            ) : (
                              <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-green-100 text-lg font-bold text-green-700">
                                {review.full_name?.trim()?.charAt(0).toUpperCase() || "T"}
                              </div>
                            )}

                            <div className="min-w-0">
                              <p className="truncate text-sm font-bold text-gray-900">
                                {review.full_name || "The Trust Nepal Member"}
                              </p>
                              <p className="mt-1 text-xs text-gray-500">
                                {new Date(review.created_at).toLocaleDateString(
                                  ne ? "ne-NP" : "en-US",
                                  { year: "numeric", month: "short", day: "numeric" }
                                )}
                              </p>
                            </div>
                          </div>

                          <div className="shrink-0">
                            <StarRating rating={review.rating} />
                          </div>
                        </div>

                        <h3 className="mt-4 break-words text-lg font-extrabold leading-snug text-gray-900">
                          {review.title || (ne ? "ग्राहक समीक्षा" : "Customer Review")}
                        </h3>

                        {review.review_text && (
                          <p className="mt-2 overflow-hidden break-words text-sm leading-6 text-gray-600 [display:-webkit-box] [-webkit-box-orient:vertical] [-webkit-line-clamp:3]">
                            {review.review_text}
                          </p>
                        )}

                        <div className="mt-3 flex items-center gap-3 border-t border-gray-100 pt-3">
  <div className="flex h-10 w-10 shrink-0 items-center justify-center overflow-hidden rounded-lg border border-gray-200 bg-green-50 text-xl">
    {reviewedBusiness.logo_url ? (
      <img
        src={reviewedBusiness.logo_url}
        alt={`${reviewedBusiness.name} logo`}
        className="h-full w-full object-contain"
      />
    ) : (
      getCategoryIcon(reviewedBusiness.categoryName)
    )}
  </div>
  <p className="min-w-0 truncate text-sm font-semibold text-gray-800">
    {reviewedBusiness.name}
  </p>
</div>
                      </Link>
                    );
                  })}
                </div>
              )}
            </div>
          </div>

        </div>
      </section>

      {/* BUSINESSES */}
      <section id="trending" className="scroll-mt-24 bg-gray-50 py-20">
        <div className="mx-auto max-w-7xl px-5">
          <div className="mb-9 flex flex-col justify-between gap-5 md:flex-row md:items-end">
            <div>
              <p className="text-sm font-bold uppercase tracking-widest text-green-700">
                {t.discover}
              </p>
              <h2 className="mt-2 text-3xl font-black md:text-4xl">
                {t.exploreBusinesses}
              </h2>
              <p className="mt-2 text-gray-500">{t.businessDescription}</p>
            </div>


          </div>


          <div className="mb-6 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <p className="text-sm font-medium text-gray-600">
              {ne ? "क्रमबद्ध गर्ने:" : "Sort by:"}
            </p>
            <select
              value={sortBy}
              onChange={(e) => setSortBy(e.target.value as "newest" | "highest" | "most")}
              className="w-full rounded-xl border border-gray-200 bg-white px-4 py-3 text-sm font-semibold text-gray-700 outline-none focus:border-green-600 sm:w-64"
            >
              <option value="newest">{ne ? "नयाँ पहिले" : "Newest"}</option>
              <option value="highest">{ne ? "उच्च रेटिङ पहिले" : "Highest Rated"}</option>
              <option value="most">{ne ? "धेरै समीक्षा पहिले" : "Most Reviewed"}</option>
            </select>
          </div>
          {businessLoading ? (
            <div className="rounded-2xl bg-white py-16 text-center text-gray-500">
              {t.loadingBusinesses}
            </div>
          ) : businessError ? (
            <div className="rounded-2xl border border-red-100 bg-white py-12 text-center">
              <p className="font-bold text-red-700">{t.couldNotLoad}</p>
              <p className="mt-2 px-4 text-sm text-gray-500">
                {businessError}
              </p>
              <button
                onClick={() => window.location.reload()}
                className="mt-5 rounded-full bg-green-700 px-6 py-3 text-sm font-bold text-white"
              >
                {t.tryAgain}
              </button>
            </div>
          ) : sortedBusinesses.length > 0 ? (
            <>
            <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
              {visibleBusinesses.map((item) => (
                <Link
                  key={item.id}
                  href={`/business/${encodeURIComponent(item.slug)}`}
                  aria-label={`View ${item.name} business profile`}
                  className="group block rounded-2xl border border-gray-100 bg-white p-6 shadow-sm transition hover:-translate-y-1 hover:border-green-200 hover:shadow-lg focus:outline-none focus:ring-2 focus:ring-green-600 focus:ring-offset-2"
                >
                  {(item.categoryName === "Books" || item.categoryName === "Movies") ? (
                    <>
                      {item.image_url && (
                        <div className="mb-4 flex h-52 items-center justify-center overflow-hidden rounded-xl bg-gray-50">
                          <img
                            src={item.image_url}
                            alt={item.categoryName === "Books" ? `${item.name} book cover` : `${item.name} movie poster`}
                            className="h-full w-full object-contain"
                          />
                        </div>
                      )}
                      <div className="flex justify-end">
                        <span className="rounded-full bg-green-50 px-3 py-1 text-xs font-bold text-green-800">
                          {categoryLabel(item.categoryName)}
                        </span>
                      </div>
                      <div className="mt-3 flex items-center gap-2">
                        <h3 className="text-lg font-extrabold text-gray-900 group-hover:text-green-700">
                          {item.name}
                        </h3>
                        {item.is_verified && (
                          <span title="Verified Business" aria-label="Verified Business" className="shrink-0 text-green-600">
                            <BadgeCheck size={19} />
                          </span>
                        )}
                      </div>
                      {item.categoryName === "Books" && item.author && (
                        <p className="mt-2 text-sm text-gray-500">
                          Author: {item.author}
                        </p>
                      )}
                      {item.categoryName === "Movies" && (
                        <>
                          {item.director && (
                            <p className="mt-2 text-sm text-gray-500">
                              Director: {item.director}
                            </p>
                          )}
                          {item.release_year && (
                            <p className="mt-1 text-sm text-gray-500">
                              Release Year: {item.release_year}
                            </p>
                          )}
                        </>
                      )}
                    </>
                  ) : (
                    <>
                      <div className="relative mb-2 h-36 overflow-hidden rounded-xl bg-gradient-to-br from-green-50 to-gray-100">
                        {item.cover_image_url && (
                          <img
                            src={item.cover_image_url}
                            alt={`${item.name} cover`}
                            className="absolute inset-0 h-full w-full object-cover"
                          />
                        )}
                        <span className="absolute bottom-3 right-3 rounded-full bg-white/95 px-3 py-1 text-xs font-bold text-green-800 shadow-sm">
                          {categoryLabel(item.categoryName)}
                        </span>
                        <div className="absolute bottom-3 left-3 flex h-16 w-16 items-center justify-center overflow-hidden rounded-xl border-2 border-white bg-white text-3xl shadow-md">
                          {item.logo_url ? (
                            <img
                              src={item.logo_url}
                              alt={`${item.name} logo`}
                              className="h-full w-full object-contain"
                            />
                          ) : (
                            getCategoryIcon(item.categoryName)
                          )}
                        </div>
                      </div>
                      <div className="mt-0 flex items-center gap-2">
                        <h3 className="text-lg font-extrabold text-gray-900 group-hover:text-green-700">
                          {item.name}
                        </h3>
                        {item.is_verified && (
                          <span title="Verified Business" aria-label="Verified Business" className="shrink-0 text-green-600">
                            <BadgeCheck size={19} />
                          </span>
                        )}
                      </div>
                      <p className="mt-1 text-sm text-gray-400">
                        {String.fromCodePoint(0x1F4CD)} {item.location || (ne ? "स्थान उपलब्ध छैन" : t.locationMissing)}
                      </p>
                    </>
                  )}

                  {item.description && (
                    <p
                      className="mt-4 overflow-hidden text-sm leading-6 text-gray-500"
                      style={{
                        display: "-webkit-box",
                        WebkitBoxOrient: "vertical",
                        WebkitLineClamp: 5,
                        overflow: "hidden",
                      }}
                    >
                      {item.description}
                    </p>
                  )}
                  <div className="mt-5 flex items-center justify-between border-t border-gray-100 pt-4">
                    <div>
                      {item.reviewCount > 0 ? (
                        <>
                          <StarRating rating={item.averageRating} />
                          <p className="mt-1 text-xs text-gray-400">
                            {item.reviewCount} {t.approvedReviews}
                          </p>
                        </>
                      ) : (
                        <p className="text-sm font-semibold text-gray-500">
                          {t.noReviews}
                        </p>
                      )}
                    </div>

                    <span className="rounded-full bg-green-50 px-4 py-2 text-xs font-bold text-green-800">
                      {t.viewProfile} {String.fromCodePoint(0x2192)}
                    </span>
                  </div>
                </Link>
              ))}
            </div>

            {visibleBusinesses.length < sortedBusinesses.length && (
              <div className="mt-10 text-center">
                <button
                  onClick={() => setVisibleCount((current) => current + 15)}
                  className="rounded-full bg-green-700 px-8 py-3.5 text-sm font-bold text-white shadow-sm transition hover:bg-green-800"
                >
                  {ne ? "थप व्यवसायहरू देखाउनुहोस्" : "Load More"}
                </button>
              </div>
            )}
            </>
          ) : (
            <div className="rounded-2xl border border-gray-100 bg-white py-16 text-center">
              <div className="text-5xl">{String.fromCodePoint(0x1F50D)}</div>
              <h3 className="mt-4 text-xl font-bold">{t.noBusinesses}</h3>
              <p className="mt-2 text-sm text-gray-500">{t.tryAnother}</p>
              <button
                onClick={() => {
                  setSearch("");
                  setActiveCategory("All");
                }}
                className="mt-5 rounded-full bg-green-700 px-6 py-3 text-sm font-bold text-white"
              >
                {t.showAll}
              </button>
            </div>
          )}
        </div>
      </section>

      {/* CALL TO ACTION */}
      <section className="bg-green-800 px-5 py-20 text-center text-white">
        <div className="mx-auto max-w-3xl">
          <div className="text-5xl">{String.fromCodePoint(0x1F4AC)}</div>
          <h2 className="mt-6 text-3xl font-black md:text-4xl">
            {t.callTitle}
          </h2>
          <p className="mx-auto mt-5 max-w-xl leading-7 text-green-100">
            {t.callDescription}
          </p>
          <Link
            href={userEmail ? "#trending" : "/auth"}
            className="mt-8 inline-block rounded-full bg-white px-8 py-4 font-extrabold text-green-800 shadow-lg transition hover:bg-green-50"
          >
            {userEmail ? t.exploreTrust : t.joinToday} {String.fromCodePoint(0x2192)}
          </Link>
        </div>
      </section>

      {/* ABOUT */}
      <section id="about" className="mx-auto max-w-7xl px-5 py-16">
        <div className="grid gap-10 md:grid-cols-2 md:items-center">
          <div>
            <h2 className="text-3xl font-black">
              {t.about} <span className="text-green-700">The Trust Nepal</span>
            </h2>
            <p className="mt-5 leading-8 text-gray-600">
              {t.aboutDescription}
            </p>
          </div>

          <div className="rounded-2xl bg-green-50 p-8">
            <p className="text-lg font-bold text-green-900">
              {t.discoverRate}
            </p>
            <p className="mt-3 text-sm leading-7 text-green-800">
              {t.aboutTagline}
            </p>
            <p className="mt-5 text-sm font-extrabold text-green-900">
              {String.fromCodePoint(0x1F1F3, 0x1F1F5)} {t.proudly}
            </p>
          </div>
        </div>
      </section>

      {/* FOOTER */}
      <footer className="bg-gray-950 px-5 py-10 text-white">
        <div className="mx-auto flex max-w-7xl flex-col justify-between gap-6 md:flex-row md:items-center">
          <div>
            <h2 className="text-2xl font-black">
              The Trust <span className="text-green-400">Nepal</span>
            </h2>
            <p className="mt-2 text-sm text-gray-400">
              {t.footerTagline}
            </p>
          </div>

          <div className="flex flex-wrap gap-5 text-sm text-gray-400">
            <a href="#categories" className="hover:text-white">
              {t.navCategories}
            </a>
            <a href="#trending" className="hover:text-white">
              {t.navBusinesses}
            </a>
            <a href="#about" className="hover:text-white">
              {t.about}
            </a>
            <Link href="/disclaimer" className="hover:text-white">
              {t.disclaimer}
            </Link>
            <Link href="/terms" className="hover:text-white">
              Terms &amp; Conditions
            </Link>
            <Link href="/privacy" className="hover:text-white">
              Privacy Policy
            </Link>
            <Link href="/contact" className="hover:text-white">
              Contact Us
            </Link>
          </div>

          <p className="text-xs text-gray-500">
            {String.fromCodePoint(0x00A9)} 2026 The Trust Nepal. {t.copyright}
          </p>
        </div>
      </footer>
    </main>
  );
}
