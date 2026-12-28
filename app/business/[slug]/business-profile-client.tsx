
"use client";

import { Suspense, useEffect, useState, useRef } from "react";
import Link from "next/link";
import Image from "next/image";
import { MessageSquare, ArrowLeft, MapPin, Reply, ArrowUpRight, UserRound, ChevronDown, ChevronUp, MoreVertical, BadgeCheck, Flag, ZoomIn, ZoomOut, RotateCcw, X } from "lucide-react";
import { supabase } from "../../../lib/supabase";

export type Business = {
  id: number;
  name: string;
  slug: string;
  is_multi_branch: boolean;
  category_id: number;
  description: string | null;
  location: string | null;
  google_maps_url: string | null;
  latitude: number | null;
  longitude: number | null;
  website: string | null;
  facebook_url: string | null;
  instagram_url: string | null;
  tiktok_url: string | null;
  youtube_url: string | null;
  email: string | null;
  phone: string | null;
  author: string | null;
  publisher: string | null;
  genre: string | null;
  language: string | null;
  publication_year: number | null;
  isbn: string | null;
  director: string | null;
  cast_members: string | null;
  release_year: number | null;
  duration: string | null;
  production_company: string | null;
  brand: string | null;
  product_type: string | null;
  model_variant: string | null;
  specifications: string | null;
  manufacturer: string | null;
  warranty_expiry: string | null;
  price: number | null;
  country_of_origin: string | null;
  image_url: string | null;
  logo_url: string | null;
  cover_image_url: string | null;
  is_verified: boolean;
  categoryName: string;
};

function getSafeSocialUrl(
  value: string | null,
  platform: "facebook" | "instagram" | "tiktok" | "youtube"
): string | null {
  if (!value) return null;

  try {
    const parsedUrl = new URL(value);
    const hostname = parsedUrl.hostname.toLowerCase();

    const allowedDomains =
      platform === "facebook"
        ? ["facebook.com", "fb.com"]
        : platform === "instagram"
          ? ["instagram.com"]
          : platform === "tiktok"
            ? ["tiktok.com"]
            : ["youtube.com", "youtu.be"];

    if (
      !["http:", "https:"].includes(parsedUrl.protocol) ||
      !allowedDomains.some(
        (domain) => hostname === domain || hostname.endsWith(`.${domain}`)
      )
    ) {
      return null;
    }

    return parsedUrl.toString();
  } catch {
    return null;
  }
}
type BusinessLocation = {
  id: number;
  branch_name: string | null;
  province: string | null;
  district: string | null;
  municipality: string | null;
  address: string | null;
  google_maps_url: string | null;
  latitude: number | null;
  longitude: number | null;
  phone: string | null;
  email: string | null;
};

type Review = {
  id: number;
  user_id: string;
  rating: number;
  title: string | null;
  review_text: string | null;
  created_at: string;
  branch_id: number | null;
  business_branches: { branch_name: string | null } | null;
  full_name: string | null;
  avatar_url: string | null;
};

type Reply = {
  id: number;
  review_id: number;
  user_id: string;
  parent_reply_id: number | null;
  reply_text: string;
  created_at: string;
  business_id: number | null;
  business_name: string | null;
  full_name: string | null;
  avatar_url: string | null;
};

type ReplyTarget = {
  reviewId: number;
  parentReplyId: number | null;
};

type ReviewDraft = {
  slug: string;
  rating: number;
  reviewTitle: string;
  reviewText: string;
  selectedBranchId?: number | null;
};

type ReplyListProps = {
  reviewId: number;
  parentReplyId: number | null;
  replies: Reply[];
  userId: string | null;
  activeTarget: ReplyTarget | null;
  replyDraft: string;
  submittingReply: boolean;
  onReplyClick: (reviewId: number, parentReplyId: number | null) => void;
  onDraftChange: (value: string) => void;
  onSubmit: (reviewId: number, parentReplyId: number | null) => void;
};

function ReplyList({
  reviewId,
  parentReplyId,
  replies,
  userId,
  activeTarget,
  replyDraft,
  submittingReply,
  onReplyClick,
  onDraftChange,
  onSubmit,
}: ReplyListProps) {
  const childReplies = replies.filter(
    (reply) => reply.parent_reply_id === parentReplyId
  );

  if (childReplies.length === 0) return null;

  return (
    <div className={parentReplyId === null ? "mt-4 space-y-4" : "mt-4 ml-5 space-y-4 border-l-2 border-gray-200 pl-4"}>
      {childReplies.map((reply) => {
        const isActive =
          activeTarget?.reviewId === reviewId &&
          activeTarget?.parentReplyId === reply.id;

        return (
          <article key={reply.id} className="rounded-xl bg-gray-50 p-4">
            <div className="flex items-center gap-3">
              {!reply.business_id && reply.avatar_url ? (
                <img
                  src={reply.avatar_url}
                  alt={reply.full_name || "User"}
                  className="h-9 w-9 rounded-full border object-cover"
                />
              ) : (
                <div className="flex h-9 w-9 items-center justify-center rounded-full bg-green-100 font-bold text-green-700">
                  {(reply.business_name || reply.full_name)?.trim()
                    ? (reply.business_name || reply.full_name)!.trim().charAt(0).toUpperCase()
                    : <UserRound size={20} className="text-gray-400" />}
                </div>
              )}

              <div className="min-w-0">
                <p className="font-semibold text-gray-900">
                  {reply.business_name || reply.full_name || "The Trust Nepal Member"}
                </p>
                <p className="text-xs text-gray-400">
                  {new Date(reply.created_at).toLocaleDateString()}
                </p>
              </div>
            </div>

            <p className="mt-3 whitespace-pre-wrap break-words leading-7 text-gray-700">
              {reply.reply_text}
            </p>

            <button
              type="button"
              onClick={() => onReplyClick(reviewId, reply.id)}
              className="mt-3 text-sm font-semibold text-green-700 hover:underline"
            >
              <Reply size={15} className="inline mr-1" /> Reply
            </button>

            {isActive && (
              <div className="mt-3 space-y-3">
                {userId ? (
                  <>
                    <textarea
                      value={replyDraft}
                      onChange={(e) => onDraftChange(e.target.value)}
                      maxLength={3000}
                      rows={3}
                      placeholder="Write your reply in Nepali or English..."
                      className="w-full rounded-lg border border-gray-300 bg-white px-4 py-3 text-gray-900 outline-none focus:border-green-600"
                    />

                    <div className="flex flex-wrap gap-2">
                      <button
                        type="button"
                        disabled={submittingReply || !replyDraft.trim()}
                        onClick={() => onSubmit(reviewId, reply.id)}
                        className="rounded-lg bg-green-700 px-5 py-2 text-sm font-semibold text-white hover:bg-green-800 disabled:opacity-50"
                      >
                        {submittingReply ? "Sending..." : "Send Reply"}
                      </button>

                      <button
                        type="button"
                        onClick={() => onReplyClick(reviewId, null)}
                        className="rounded-lg border border-gray-300 px-5 py-2 text-sm font-semibold text-gray-600"
                      >
                        Cancel
                      </button>
                    </div>
                  </>
                ) : (
                  <div className="rounded-lg bg-white p-4 text-sm text-gray-700">
                    Please login to reply.
                    <Link
                      href="/auth"
                      className="ml-2 font-semibold text-green-700 hover:underline"
                    >
                      Login
                    </Link>
                  </div>
                )}
              </div>
            )}

            <ReplyList
              reviewId={reviewId}
              parentReplyId={reply.id}
              replies={replies}
              userId={userId}
              activeTarget={activeTarget}
              replyDraft={replyDraft}
              submittingReply={submittingReply}
              onReplyClick={onReplyClick}
              onDraftChange={onDraftChange}
              onSubmit={onSubmit}
            />
          </article>
        );
      })}
    </div>
  );
}

export default function BusinessProfilePage({
  slug,
  initialBusiness,
}: {
  slug: string;
  initialBusiness: Business | null;
}) {
  return (
    <Suspense
      fallback={
        <main className="flex min-h-screen items-center justify-center bg-gray-50">
          <p className="text-lg font-medium text-gray-600">
            Loading business profile...
          </p>
        </main>
      }
    >
      <BusinessProfileContent
        slug={slug}
        initialBusiness={initialBusiness}
      />
    </Suspense>
  );
}

function BusinessProfileContent({
  slug,
  initialBusiness,
}: {
  slug: string;
  initialBusiness: Business | null;
}) {

  const [business, setBusiness] = useState<Business | null>(initialBusiness);
  const [businessLocations, setBusinessLocations] = useState<BusinessLocation[]>([]);
  const [selectedBranchId, setSelectedBranchId] = useState<number | null>(null);
  const [branchStats, setBranchStats] = useState<Record<number, { averageRating: number; totalReviews: number }>>({});
  const [branchSearch, setBranchSearch] = useState("");
  const [reviews, setReviews] = useState<Review[]>([]);
  const [totalReviews, setTotalReviews] = useState(0);
  const [averageRating, setAverageRating] = useState(0);
  const [loadingMoreReviews, setLoadingMoreReviews] = useState(false);
  const [loadMoreError, setLoadMoreError] = useState("");
  const [replies, setReplies] = useState<Reply[]>([]);
  const [loading, setLoading] = useState(initialBusiness === null);
  const [error, setError] = useState("");
  const [lightboxImage, setLightboxImage] = useState<{ src: string; alt: string } | null>(null);
  const [lightboxZoom, setLightboxZoom] = useState(1);

  const [isBusinessMenuOpen, setIsBusinessMenuOpen] = useState(false);
  const businessMenuRef = useRef<HTMLDivElement | null>(null);
  const [isReportModalOpen, setIsReportModalOpen] = useState(false);
  const [reportReason, setReportReason] = useState("fake_or_misleading");
  const [reportDetails, setReportDetails] = useState("");
  const [reportSubmitting, setReportSubmitting] = useState(false);
  const [reportMessage, setReportMessage] = useState("");
  const [reportError, setReportError] = useState("");

  useEffect(() => {
    if (!isBusinessMenuOpen) return;

    const handleOutsideClick = (event: PointerEvent) => {
      if (
        businessMenuRef.current &&
        event.target instanceof Node &&
        !businessMenuRef.current.contains(event.target)
      ) {
        setIsBusinessMenuOpen(false);
      }
    };

    const handleMenuEscape = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        setIsBusinessMenuOpen(false);
      }
    };

    document.addEventListener("pointerdown", handleOutsideClick);
    window.addEventListener("keydown", handleMenuEscape);

    return () => {
      document.removeEventListener("pointerdown", handleOutsideClick);
      window.removeEventListener("keydown", handleMenuEscape);
    };
  }, [isBusinessMenuOpen]);

  useEffect(() => {
    if (!lightboxImage) return;

    const handleEscape = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        setLightboxImage(null);
        setLightboxZoom(1);
      }
    };

    window.addEventListener("keydown", handleEscape);
    return () => window.removeEventListener("keydown", handleEscape);
  }, [lightboxImage]);

  const [userId, setUserId] = useState<string | null>(null);
  const [authLoading, setAuthLoading] = useState(true);

  const [rating, setRating] = useState(5);
  const [reviewTitle, setReviewTitle] = useState("");
  const [reviewTitleManuallyEdited, setReviewTitleManuallyEdited] = useState(false);
  const [contactInfoElement, setContactInfoElement] = useState<HTMLDivElement | null>(null);
  const [contactInfoHeight, setContactInfoHeight] = useState<number | null>(null);
  const [descriptionExpanded, setDescriptionExpanded] = useState(false);
  const [reviewText, setReviewText] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [submitMessage, setSubmitMessage] = useState("");
  const [submitError, setSubmitError] = useState("");

  async function handleBusinessReportSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();

    if (!business || !userId) {
      setReportError("Please login before submitting a report.");
      return;
    }

    if (reportDetails.trim().length > 2000) {
      setReportError("Additional details must be 2000 characters or fewer.");
      return;
    }

    setReportSubmitting(true);
    setReportError("");
    setReportMessage("");

    try {
      const { error: reportInsertError } = await (supabase as any)
        .from("business_reports")
        .insert({
          business_id: business.id,
          user_id: userId,
          reason: reportReason,
          details: reportDetails.trim() || null,
          status: "pending",
        });

      if (reportInsertError) throw reportInsertError;

      setReportMessage("Thank you. Your report has been submitted for admin review.");
      setReportDetails("");
      setReportReason("fake_or_misleading");
    } catch (err) {
      console.error("Business report submission failed:", err);
      setReportError(
        err instanceof Error
          ? err.message
          : "Unable to submit your report. Please try again."
      );
    } finally {
      setReportSubmitting(false);
    }
  }

  const reviewDraftKey = `trustnepal_review_draft:${slug}`;
  const autoSubmitStarted = useRef(false);
  const reviewSectionRef = useRef<HTMLElement | null>(null);

  function getAutoReviewTitle(value: number): string {
    if (value <= 2) return "Below Average - Needs Improvement";
    if (value <= 3) return "Average";
    if (value === 3.5) return "Good";
    if (value === 4) return "Very Good";
    if (value === 4.5) return "Excellent";
    return "Outstanding";
  }

  useEffect(() => {
    const element = contactInfoElement;
    if (!element) {
      setContactInfoHeight(null);
      return;
    }

    const updateHeight = () => {
      const height = element.getBoundingClientRect().height;

setContactInfoHeight(height);
    };

    updateHeight();
    const observer = new ResizeObserver(updateHeight);
    observer.observe(element);

    return () => observer.disconnect();
  }, [contactInfoElement]);

  useEffect(() => {
    if (authLoading || !userId || !business) return;
    if (autoSubmitStarted.current) return;

    autoSubmitStarted.current = true;

    try {
      const savedDraft = localStorage.getItem(reviewDraftKey);
      if (!savedDraft) return;

      const draft = JSON.parse(savedDraft) as ReviewDraft;

      if (
        draft.slug !== slug ||
        !draft.reviewTitle ||
        !draft.reviewText ||
        draft.rating < 1 ||
        draft.rating > 5
      ) {
        return;
      }

      queueMicrotask(() => {
        setRating(draft.rating);
        setReviewTitle(draft.reviewTitle);
        setReviewTitleManuallyEdited(true);
        setReviewText(draft.reviewText);
        setSelectedBranchId(draft.selectedBranchId ?? null);
        setSubmitMessage(
          "Your saved review has been restored. Please submit it below."
        );
      });
    } catch {
      queueMicrotask(() => {
        setSubmitError("Unable to restore your saved review.");
      });
    }
  }, [authLoading, userId, business, reviewDraftKey, slug]);

  function saveReviewDraft(): boolean {
    if (!reviewTitle.trim() || !reviewText.trim()) {
      setSubmitError("Please fill in both the title and review.");
      return false;
    }

    const draft: ReviewDraft = {
      slug,
      rating,
      reviewTitle: reviewTitle.trim(),
      reviewText: reviewText.trim(),
      selectedBranchId,
    };

    try {
      localStorage.setItem(reviewDraftKey, JSON.stringify(draft));
      return true;
    } catch {
      setSubmitError("Unable to save your review. Please try again.");
      return false;
    }
  }

  const [activeReplyTarget, setActiveReplyTarget] =
    useState<ReplyTarget | null>(null);
  const [replyDraft, setReplyDraft] = useState("");
  const [submittingReply, setSubmittingReply] = useState(false);
  const [replyError, setReplyError] = useState("");
  const [replyMessage, setReplyMessage] = useState("");

  useEffect(() => {
    async function checkUser() {
      const {
        data: { session },
      } = await supabase.auth.getSession();

      setUserId(session?.user.id ?? null);
      setAuthLoading(false);
    }

    checkUser();

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((_event, session) => {
      setUserId(session?.user.id ?? null);
      setAuthLoading(false);
    });

    return () => {
      subscription.unsubscribe();
    };
  }, []);

  const REVIEWS_PAGE_SIZE = 10;

  async function loadReviews(businessId: number) {
    const [statsResult, reviewsResult] = await Promise.all([
      (supabase as any).rpc("get_business_review_stats", {
        p_business_id: businessId,
      }),
      supabase
        .from("reviews")
        .select("id, user_id, rating, title, review_text, created_at, branch_id")
        .eq("business_id", businessId)
        .eq("status", "approved")
        .order("created_at", { ascending: false })
        .order("id", { ascending: false })
        .range(0, REVIEWS_PAGE_SIZE - 1),
    ]);

    if (statsResult.error) throw statsResult.error;
    if (reviewsResult.error) throw reviewsResult.error;

    const stats = statsResult.data?.[0];
    setTotalReviews(Number(stats?.total_reviews ?? 0));
    setAverageRating(Number(stats?.average_rating ?? 0));

    const data = reviewsResult.data;

    const reviewRows = data ?? [];

    if (reviewRows.length === 0) {
      setReviews([]);
      await loadReplies([]);
      return;
    }

    const branchIds = [...new Set(reviewRows.map((review) => review.branch_id).filter((id): id is number => id !== null))];
    const reviewUserIds = [
      ...new Set(reviewRows.map((review) => review.user_id)),
    ];

    const [branchResult, profileResult] = await Promise.all([
      branchIds.length > 0
        ? supabase
            .from("business_branches")
            .select("id, branch_name")
            .in("id", branchIds)
        : Promise.resolve({ data: [], error: null }),
      supabase
        .from("public_profiles")
        .select("user_id, full_name, avatar_url")
        .in("user_id", reviewUserIds),
    ]);

    if (branchResult.error) throw branchResult.error;
    if (profileResult.error) throw profileResult.error;

    const branchMap = new Map<number, { branch_name: string | null }>();
    (branchResult.data ?? []).forEach((branch) => {
      branchMap.set(branch.id, { branch_name: branch.branch_name });
    });

    const profileData = profileResult.data;

    const profileMap = new Map(
      (profileData ?? []).map((profile) => [
        profile.user_id,
        {
          full_name: profile.full_name,
          avatar_url: profile.avatar_url,
        },
      ])
    );

    const reviewsWithProfiles: Review[] = reviewRows.map((review) => {
      const profile = profileMap.get(review.user_id);
      return {
        ...review,
        business_branches: review.branch_id ? branchMap.get(review.branch_id) ?? null : null,
        full_name: profile?.full_name ?? null,
        avatar_url: profile?.avatar_url ?? null,
      };
    });

    setReviews(reviewsWithProfiles);
    await loadReplies(reviewRows.map((review) => review.id));
  }

  async function loadReplies(reviewIds: number[], append = false) {
    if (reviewIds.length === 0) {
      if (!append) setReplies([]);
      return;
    }

    const { data, error } = await supabase
      .from("review_replies")
      .select("id, review_id, user_id, parent_reply_id, reply_text, created_at, business_id")
      .in("review_id", reviewIds)
      .eq("status", "approved")
      .order("created_at", { ascending: true });

    if (error) throw error;

    const replyRows = data ?? [];

    if (replyRows.length === 0) {
      if (!append) setReplies([]);
      return;
    }

    const replyUserIds = [
      ...new Set(replyRows.map((reply) => reply.user_id)),
    ];

    // These lookups do not depend on one another.
    const [
      { data: profileData, error: profileError },
      { data: relatedReviews, error: relatedReviewsError },
    ] = await Promise.all([
      supabase
        .from("public_profiles")
        .select("user_id, full_name, avatar_url")
        .in("user_id", replyUserIds),
      // Resolve business identity from review records, not React business state.
      supabase
        .from("reviews")
        .select("id, business_id")
        .in("id", reviewIds),
    ]);

    if (profileError) throw profileError;
    if (relatedReviewsError) throw relatedReviewsError;

    const profileMap = new Map(
      (profileData ?? []).map((profile) => [
        profile.user_id,
        {
          full_name: profile.full_name,
          avatar_url: profile.avatar_url,
        },
      ])
    );

    const reviewBusinessMap = new Map<number, number>(
      (relatedReviews ?? []).map((review) => [
        Number(review.id),
        Number(review.business_id),
      ])
    );

    const relatedBusinessIds = [
      ...new Set(
        (relatedReviews ?? [])
          .map((review) => Number(review.business_id))
          .filter((id) => Number.isSafeInteger(id) && id > 0)
      ),
    ];

    const businessNameMap = new Map<number, string>();

    // Business names and active memberships can also be fetched together.
    const businessRowsPromise =
      relatedBusinessIds.length > 0
        ? supabase
            .from("businesses")
            .select("id, name")
            .in("id", relatedBusinessIds)
        : Promise.resolve({ data: [], error: null });

    const businessMembersPromise = supabase
      .from("business_memberships")
      .select("business_id, user_id")
      .in("business_id", relatedBusinessIds)
      .in("user_id", replyUserIds)
      .eq("is_active", true);

    const [
      { data: businessRows, error: businessRowsError },
      { data: businessMembers },
    ] = await Promise.all([
      businessRowsPromise,
      businessMembersPromise,
    ]);

    if (businessRowsError) throw businessRowsError;

    for (const item of businessRows ?? []) {
      businessNameMap.set(Number(item.id), item.name);
    }

    // Membership lookup is optional; it must not prevent approved replies from displaying.

    const businessMemberKeys = new Set(
      (businessMembers ?? []).map(
        (member) => `${Number(member.business_id)}:${member.user_id}`
      )
    );

    const repliesWithProfiles: Reply[] = replyRows.map((reply) => {
      const profile = profileMap.get(reply.user_id);
      const reviewBusinessId = reviewBusinessMap.get(Number(reply.review_id));
      const resolvedBusinessId =
        reviewBusinessId !== undefined ? reviewBusinessId : null;

      const isBusinessReply =
        resolvedBusinessId !== null &&
        (
          Number(reply.business_id) === resolvedBusinessId ||
          (
            reply.business_id === null &&
            businessMemberKeys.has(
              `${resolvedBusinessId}:${reply.user_id}`
            )
          )
        );

      return {
        ...reply,
        business_name:
          isBusinessReply && resolvedBusinessId !== null
            ? businessNameMap.get(resolvedBusinessId) ?? null
            : null,
        full_name: profile?.full_name ?? null,
        avatar_url: profile?.avatar_url ?? null,
      };
    });

    setReplies((current) =>
      append
        ? [
            ...current.filter(
              (existing) => !reviewIds.includes(existing.review_id)
            ),
            ...repliesWithProfiles,
          ]
        : repliesWithProfiles
    );
  }

  async function loadMoreReviews() {
    if (!business || loadingMoreReviews || reviews.length >= totalReviews) {
      return;
    }

    setLoadingMoreReviews(true);
    setLoadMoreError("");

    try {
      const offset = reviews.length;

      const { data, error } = await supabase
        .from("reviews")
        .select("id, user_id, rating, title, review_text, created_at, branch_id")
        .eq("business_id", business.id)
        .eq("status", "approved")
        .order("created_at", { ascending: false })
        .order("id", { ascending: false })
        .range(offset, offset + REVIEWS_PAGE_SIZE - 1);

      if (error) throw error;

      const reviewRows = data ?? [];
      if (reviewRows.length === 0) return;

      const branchIds = [...new Set(reviewRows.map((review) => review.branch_id).filter((id): id is number => id !== null))];
      const branchMap = new Map<number, { branch_name: string | null }>();

      const reviewUserIds = [
        ...new Set(reviewRows.map((review) => review.user_id)),
      ];

      // Branch names and reviewer profiles are independent lookups.
      const branchDataPromise =
        branchIds.length > 0
          ? supabase
              .from("business_branches")
              .select("id, branch_name")
              .in("id", branchIds)
          : Promise.resolve({ data: [], error: null });

      const [branchResult, profileResult] = await Promise.all([
        branchDataPromise,
        supabase
          .from("public_profiles")
          .select("user_id, full_name, avatar_url")
          .in("user_id", reviewUserIds),
      ]);

      if (branchResult.error) throw branchResult.error;
      if (profileResult.error) throw profileResult.error;

      (branchResult.data ?? []).forEach((branch) => {
        branchMap.set(branch.id, { branch_name: branch.branch_name });
      });

      const profileData = profileResult.data;

      const profileMap = new Map(
        (profileData ?? []).map((profile) => [
          profile.user_id,
          {
            full_name: profile.full_name,
            avatar_url: profile.avatar_url,
          },
        ])
      );

      const reviewsWithProfiles: Review[] = reviewRows.map((review) => {
        const profile = profileMap.get(review.user_id);
        return {
          ...review,
          business_branches: review.branch_id ? branchMap.get(review.branch_id) ?? null : null,
          full_name: profile?.full_name ?? null,
          avatar_url: profile?.avatar_url ?? null,
        };
      });

      setReviews((current) => [...current, ...reviewsWithProfiles]);
      await loadReplies(
        reviewRows.map((review) => review.id),
        true
      );
    } catch (err) {
      setLoadMoreError(
        err instanceof Error ? err.message : "Unable to load more reviews."
      );
    } finally {
      setLoadingMoreReviews(false);
    }
  }
  useEffect(() => {
    async function loadBusiness() {
      if (!initialBusiness) setLoading(true);
      setError("");

      try {
                // 1. Use server-provided business data when available.
        // Keep the client fetch as a fallback.
        let businessData: Business | null = initialBusiness;

        if (!businessData) {
          const { data, error: businessError } = await supabase
            .from("businesses")
            .select(
              "id, name, slug, category_id, description, location, website, facebook_url, instagram_url, tiktok_url, youtube_url, email, phone, author, publisher, genre, language, publication_year, isbn, director, cast_members, release_year, duration, production_company, brand, product_type, model_variant, specifications, manufacturer, warranty_expiry, price, country_of_origin, image_url, logo_url, cover_image_url, is_verified, is_multi_branch, latitude, longitude, google_maps_url"
            )
            .eq("slug", slug)
            .maybeSingle();

          if (businessError) throw businessError;

          businessData = data
            ? ({ ...data, categoryName: "Other" } as Business)
            : null;
        }

        if (!businessData) {
          setBusiness(null);
          setError("This business could not be found.");
          return;
        }

        const loadedBusiness = businessData;
// 2. Display the main business profile immediately.
        setBusiness(loadedBusiness);

        setBusinessLocations([]);
        setBranchStats({});

        // Do not make the main profile wait for optional data.
        setLoading(false);

        // 3. Load category independently.
        const loadCategory = async () => {
          try {
            const { data, error } = await supabase
              .from("categories")
              .select("name")
              .eq("id", loadedBusiness.category_id)
              .maybeSingle();

            if (error) throw error;

            setBusiness((current) =>
              current
                ? {
                    ...current,
                    categoryName: data?.name ?? "Other",
                  }
                : current
            );
          } catch (err) {
            console.error("Business category loading failed:", err);
          }
        };

        // 4. Load active branch locations independently.
        const loadLocations = async () => {
          try {
            const { data, error } = await (supabase as any)
              .from("business_branches")
              .select(
                "id, branch_name, province, district, municipality, address, google_maps_url, latitude, longitude, phone, email"
              )
              .eq("business_id", loadedBusiness.id)
              .eq("is_active", true)
              .order("created_at", { ascending: true });

            if (error) throw error;

            setBusinessLocations(data ?? []);
          } catch (err) {
            console.error("Business locations loading failed:", err);
          }
        };

        // 5. Calculate branch statistics independently.
        const loadBranchStats = async () => {
          try {
            const { data, error } = await supabase
              .from("reviews")
              .select("branch_id, rating")
              .eq("business_id", loadedBusiness.id)
              .eq("status", "approved")
              .not("branch_id", "is", null);

            if (error) throw error;

            const calculatedBranchStats: Record<
              number,
              { averageRating: number; totalReviews: number }
            > = {};

            (data ?? []).forEach((review) => {
              if (review.branch_id === null) return;

              if (!calculatedBranchStats[review.branch_id]) {
                calculatedBranchStats[review.branch_id] = {
                  averageRating: 0,
                  totalReviews: 0,
                };
              }

              calculatedBranchStats[review.branch_id].averageRating +=
                review.rating;

              calculatedBranchStats[review.branch_id].totalReviews += 1;
            });

            Object.keys(calculatedBranchStats).forEach((branchId) => {
              const stats = calculatedBranchStats[Number(branchId)];

              stats.averageRating = Number(
                (stats.averageRating / stats.totalReviews).toFixed(1)
              );
            });

            setBranchStats(calculatedBranchStats);
          } catch (err) {
            console.error("Branch review statistics loading failed:", err);
          }
        };

        // 6. Load Trust Nepal reviews and replies independently.
        const loadPublicReviews = async () => {
          try {
            await loadReviews(loadedBusiness.id);
          } catch (err) {
            console.error("Business reviews loading failed:", err);
          }
        };

        await Promise.all([
          loadCategory(),
          loadLocations(),
          loadBranchStats(),
          loadPublicReviews(),
        ]);
      } catch (err) {
        setError(
          err instanceof Error
            ? err.message
            : "Unable to load business information."
        );
      } finally {
        setLoading(false);
      }
    }

    if (slug) {
      loadBusiness();
    }
  }, [slug, initialBusiness]);

  async function handleReviewSubmit(
    e: React.FormEvent<HTMLFormElement>
  ) {
    e.preventDefault();

    setSubmitMessage("");
    setSubmitError("");

    if (!business) {
      setSubmitError("Business information is not available.");
      return;
    }

    if (!reviewTitle.trim() || !reviewText.trim()) {
      setSubmitError("Please fill in both the title and review.");
      return;
    }

    if (!userId) {
      if (!saveReviewDraft()) return;

      window.location.href = `/auth?next=${encodeURIComponent(
        `/business/${slug}`
      )}`;
      return;
    }

    setSubmitting(true);

    try {
      const {
        data: { session },
        error: sessionError,
      } = await supabase.auth.getSession();

      if (sessionError || !session?.access_token) {
        throw new Error("Your login session has expired. Please sign in again.");
      }

      const response = await fetch("/api/reviews/submit", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${session.access_token}`,
        },
        body: JSON.stringify({
          business_id: business.id,
          rating,
          title: reviewTitle.trim(),
          review_text: reviewText.trim(),
          branch_id: business.is_multi_branch ? selectedBranchId : null,
        }),
      });

      const result = (await response.json()) as {
        success?: boolean;
        decision?: "auto_approved" | "held_for_review" | "moderation_unavailable";
        moderationReason?: "profanity";
        error?: string;
      };

      if (!response.ok || !result.success) {
        throw new Error(
          result.error || "Unable to submit your review. Please try again."
        );
      }

      localStorage.removeItem(reviewDraftKey);

      await loadReviews(business.id);

      setRating(5);
      setReviewTitle("");
      setReviewTitleManuallyEdited(false);
      setReviewText("");
      setSelectedBranchId(null);

      setSubmitMessage(
        result.decision === "auto_approved"
          ? "Your review has been published successfully."
          : result.moderationReason === "profanity"
            ? "Your review contains language that may not comply with The Trust Nepal's Review Policy. Therefore, it has been forwarded to our admin team for approval. It will be published publicly if approved."
            : "Your review has been submitted and is awaiting review. It will appear publicly after approval."
      );
    } catch (err) {
      console.error("Review submission failed:", err);

      const errorMessage =
        err instanceof Error
          ? err.message
          : err && typeof err === "object" && "message" in err
            ? String(err.message)
            : "Unable to submit your review. Please try again.";

      setSubmitError(errorMessage);
    } finally {
      setSubmitting(false);
    }
  }

  function openReplyForm(reviewId: number, parentReplyId: number | null) {
    setReplyError("");
    setReplyMessage("");

    if (
      activeReplyTarget?.reviewId === reviewId &&
      activeReplyTarget?.parentReplyId === parentReplyId
    ) {
      setActiveReplyTarget(null);
      setReplyDraft("");
      return;
    }

    setActiveReplyTarget({ reviewId, parentReplyId });
    setReplyDraft("");
  }

  async function handleReplySubmit(
    reviewId: number,
    parentReplyId: number | null
  ) {
    setReplyError("");
    setReplyMessage("");

    if (!userId) {
      setReplyError("Please login before replying.");
      return;
    }

    if (!replyDraft.trim()) {
      setReplyError("Please write a reply first.");
      return;
    }

    if (replyDraft.trim().length > 3000) {
      setReplyError("Your reply cannot exceed 3000 characters.");
      return;
    }

    setSubmittingReply(true);

    try {
      const {
        data: { session },
        error: sessionError,
      } = await supabase.auth.getSession();

      if (sessionError || !session?.access_token) {
        throw new Error("Your login session has expired. Please sign in again.");
      }

      const response = await fetch("/api/replies/submit", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${session.access_token}`,
        },
        body: JSON.stringify({
          review_id: reviewId,
          parent_reply_id: parentReplyId,
          reply_text: replyDraft.trim(),
        }),
      });

      const result = (await response.json()) as {
        success?: boolean;
        decision?: string;
        error?: string;
      };

      if (!response.ok || !result.success) {
        throw new Error(result.error || "Unable to submit your reply.");
      }

      setReplyDraft("");
      setActiveReplyTarget(null);

      if (result.decision === "auto_approved") {
        const approvedReviewIds = reviews.map((review) => review.id);
        await loadReplies(approvedReviewIds);
        setReplyMessage("Your reply has been approved and posted successfully.");
      } else if (result.decision === "held_for_review") {
        setReplyMessage("Your reply has been submitted and is waiting for moderator review.");
      } else {
        setReplyMessage("Your reply has been submitted and is waiting for moderation.");
      }
    } catch (err) {
      setReplyError(
        err instanceof Error
          ? err.message
          : "Unable to post your reply. Please try again."
      );
    } finally {
      setSubmittingReply(false);
    }
  }

if (loading) {
    return (
      <main className="flex min-h-screen items-center justify-center bg-gray-50">
        <p className="text-lg font-medium text-gray-600">
          Loading business profile...
        </p>
      </main>
    );
  }

  if (!business) {
    return (
      <main className="min-h-screen bg-gray-50 px-4 py-20 text-center">
        <h1 className="text-2xl font-bold text-gray-900">
          Business not found
        </h1>
        <p className="mt-3 text-gray-600">
          {error || "This business is not available."}
        </p>
        <Link
          href="/"
          className="mt-6 inline-block rounded-lg bg-green-700 px-6 py-3 font-semibold text-white"
        >
          Back to Homepage
        </Link>
      </main>
    );
  }

  const filteredBranches = businessLocations.filter((branch) => {
    const searchText = branchSearch.trim().toLowerCase();
    const searchableText = [
      branch.branch_name,
      branch.province,
      branch.district,
      branch.municipality,
      branch.address,
    ].filter(Boolean).join(" ").toLowerCase();

    return !searchText || searchableText.includes(searchText);
  });

  return (
    <main className="min-h-screen bg-gray-50">
      <header className="sticky top-0 z-50 border-b border-gray-100 bg-white/95 backdrop-blur">
        <div className="mx-auto flex max-w-7xl items-center justify-between gap-3 px-5 py-4">
          <Link href="/" className="flex shrink-0 items-center gap-2">
            <div className="flex h-10 w-10 items-center justify-center rounded-full bg-white">
              <Image
                src="/the-trust-nepal-official.webp"
                alt="The Trust Nepal"
                width={40}
                height={40}
                priority
                className="h-full w-full rounded-full object-contain"
              />
            </div>

            <div>
              <h1 className="text-2xl font-extrabold tracking-tight">
                <span className="text-[#003893]">THE </span><span className="text-[#DC143C]">TRUST </span><span className="text-[#003893]">NEPAL</span>
              </h1>
              <p className="text-[10px] font-semibold tracking-widest text-gray-400">
                NEPAL'S REVIEW PLATFORM
              </p>
            </div>
          </Link>

          <div className="flex items-center gap-2">


            <Link
              href="/"
              aria-label="Back to homepage"
              className="flex h-10 w-10 items-center justify-center rounded-full text-gray-600 hover:bg-gray-100 hover:text-green-700"
            >
              <ArrowLeft size={18} />
            </Link>
          </div>
        </div>
      </header>

      <div className="mx-auto max-w-7xl px-5 py-6">
        <section className="relative rounded-2xl border border-gray-200 bg-white p-6 shadow-sm md:p-10">
          <div className="absolute right-4 top-4 z-40">
            <div ref={businessMenuRef} className="relative">
              <button
                type="button"
                onClick={() => setIsBusinessMenuOpen((open) => !open)}
                aria-label="Business options"
                aria-expanded={isBusinessMenuOpen}
                className="flex h-10 w-10 items-center justify-center rounded-full border border-gray-200 bg-white text-gray-700 shadow-md hover:bg-gray-50"
              >
                <MoreVertical size={21} />
              </button>

              {isBusinessMenuOpen && (
                <div className="absolute right-0 top-12 z-[60] w-60 overflow-hidden rounded-xl border border-gray-200 bg-white py-2 shadow-xl">
                  {!business.is_verified && (
                    <Link
                      href="/auth?mode=business"
                      onClick={() => setIsBusinessMenuOpen(false)}
                      className="flex items-center gap-3 px-4 py-3 text-sm font-semibold text-gray-800 hover:bg-green-50"
                    >
                      <BadgeCheck size={18} className="text-green-700" />
                      Claim Your Business
                    </Link>
                  )}

                  <button
                    type="button"
                    onClick={() => {
                      setIsBusinessMenuOpen(false);
                      setReportMessage("");
                      setReportError("");
                      setIsReportModalOpen(true);
                    }}
                    className="flex w-full items-center gap-3 px-4 py-3 text-left text-sm font-semibold text-gray-800 hover:bg-red-50"
                  >
                    <Flag size={18} className="text-red-600" />
                    Report This Business
                  </button>
                </div>
              )}
            </div>
          </div>
          {business.categoryName !== "Books" && business.categoryName !== "Movies" && business.categoryName !== "Products" && (business.cover_image_url || business.logo_url) && (
            <div className="relative mb-7 h-44 overflow-hidden rounded-xl bg-gradient-to-br from-green-50 to-gray-100 md:h-56">
              {business.cover_image_url && (
                <button
                  type="button"
                  onClick={() => {
                    setLightboxImage({
                      src: business.cover_image_url!,
                      alt: `${business.name} cover`,
                    });
                    setLightboxZoom(1);
                  }}
                  aria-label={`View ${business.name} cover image larger`}
                  className="absolute inset-0 h-full w-full cursor-zoom-in"
                >
                  <img
                    src={business.cover_image_url}
                    alt={`${business.name} cover`}
                    className="h-full w-full object-cover"
                  />
                </button>
              )}
              {business.logo_url && (
                <button
                  type="button"
                  onClick={() => {
                    setLightboxImage({
                      src: business.logo_url!,
                      alt: `${business.name} logo`,
                    });
                    setLightboxZoom(1);
                  }}
                  aria-label={`View ${business.name} logo larger`}
                  className="absolute bottom-4 left-4 flex h-20 w-20 cursor-zoom-in items-center justify-center overflow-hidden rounded-xl border-2 border-white bg-white p-1 shadow-lg md:h-24 md:w-24"
                >
                  <img
                    src={business.logo_url}
                    alt={`${business.name} logo`}
                    className="h-full w-full object-contain"
                  />
                </button>
              )}
              <span className="absolute bottom-4 right-4 rounded-full bg-white/95 px-4 py-2 text-sm font-bold text-green-800 shadow-md">
                {business.categoryName}
              </span>
            </div>
          )}
          {(business.categoryName === "Books" ||
            business.categoryName === "Movies" ||
            (business.categoryName === "Products" || (!business.cover_image_url && !business.logo_url))) && (
            <span className="inline-block rounded-full bg-green-50 px-4 py-2 text-sm font-semibold text-green-700">
              {business.categoryName}
            </span>
          )}

          <div className="mt-5 flex flex-wrap items-center gap-3">
            <h1 className="text-3xl font-extrabold text-gray-900 md:text-4xl">
              {business.name}
            </h1>

            {business.is_verified && (
              <span
                title="Verified Business"
                aria-label="Verified Business"
                className="inline-flex items-center justify-center text-green-600"
              >
                <BadgeCheck size={23} />
              </span>
            )}
          </div>
          <div className="mt-3 flex flex-wrap items-center gap-x-6 gap-y-2">
            <div className="flex items-center gap-2">
              <span className="text-sm font-medium text-gray-600">
                Average Rating
              </span>
              {totalReviews > 0 ? (
                <div className="flex items-center gap-1.5">
                  <div className="flex items-center gap-0.5">
                    {[1, 2, 3, 4, 5].map((star) => {
                      const fill = Math.max(0, Math.min(100, (averageRating - star + 1) * 100));
                      const starColor =
                        averageRating >= 4.5 ? "#00A878" :
                        averageRating >= 3.5 ? "#73B85A" :
                        averageRating >= 2.5 ? "#E8B43A" :
                        averageRating >= 1.5 ? "#E98236" :
                        "#D94B4B";

                      return (
                        <span key={star} className="relative flex h-[22px] w-[22px] items-center justify-center overflow-hidden rounded-[2px] bg-gray-200">
                          <span className="absolute inset-0 flex items-center justify-center text-base text-white">
                            {String.fromCodePoint(0x2605)}
                          </span>
                          <span className="absolute inset-y-0 left-0 flex items-center justify-center overflow-hidden" style={{ width: `${fill}%`, backgroundColor: starColor }}>
                            <span className="flex h-full w-[22px] shrink-0 items-center justify-center text-base text-white">
                              {String.fromCodePoint(0x2605)}
                            </span>
                          </span>
                        </span>
                      );
                    })}
                  </div>
                  <span className="text-lg font-bold text-gray-900">{averageRating.toFixed(1)}</span>
                </div>
              ) : (
                <span className="text-lg font-bold text-gray-500">{String.fromCodePoint(0x2026)}</span>
              )}
            </div>
            <div className="flex items-center gap-2">
              <span className="text-sm font-medium text-gray-600">
                Total Reviews
              </span>
              <span className="text-lg font-bold text-gray-900">
                {totalReviews}
              </span>
            </div>
          </div>

          {(business.categoryName === "Books" || business.categoryName === "Movies") && (
            <div className="mt-6 rounded-xl border border-gray-200 bg-gray-50 p-5">
              <div className="grid grid-cols-1 gap-6 md:grid-cols-[220px_1fr]">
                {business.image_url && (
                  <div className="flex justify-center">
                    <img
                      src={business.image_url}
                      alt={business.categoryName === "Books" ? `${business.name} book cover` : `${business.name} movie poster`}
                      className="max-h-[340px] w-full max-w-[220px] rounded-lg object-contain shadow-sm"
                    />
                  </div>
                )}

                <div>
                  <h2 className="text-xl font-bold text-gray-900">
                    {business.categoryName === "Books" ? "Book Details" : "Movie Details"}
                  </h2>

                  <div className="mt-4 space-y-3 text-gray-700">
                    {business.categoryName === "Books" ? (
                      <>
                        {business.author && <p><span className="font-semibold">Author: </span>{business.author}</p>}
                        {business.publisher && <p><span className="font-semibold">Publisher: </span>{business.publisher}</p>}
                        {business.isbn && <p><span className="font-semibold">ISBN: </span>{business.isbn}</p>}
                        {business.publication_year && <p><span className="font-semibold">Publication Year: </span>{business.publication_year}</p>}
                      </>
                    ) : (
                      <>
                        {business.director && <p><span className="font-semibold">Director: </span>{business.director}</p>}
                        {business.cast_members && <p><span className="font-semibold">Cast: </span>{business.cast_members}</p>}
                        {business.release_year && <p><span className="font-semibold">Release Year: </span>{business.release_year}</p>}
                        {business.duration && <p><span className="font-semibold">Duration: </span>{business.duration}</p>}
                        {business.production_company && <p><span className="font-semibold">Production Company: </span>{business.production_company}</p>}
                      </>
                    )}

                    {business.genre && <p><span className="font-semibold">Genre: </span>{business.genre}</p>}
                    {business.language && <p><span className="font-semibold">Language: </span>{business.language}</p>}
                  </div>
                </div>
              </div>

              {business.description && (
                <div className="mt-6 border-t border-gray-200 pt-5">
                  <h3 className="text-lg font-bold text-gray-900">
                    {business.categoryName === "Books" ? "About This Book" : "About This Movie"}
                  </h3>
                  <p className="mt-3 whitespace-pre-wrap leading-7 text-gray-600">
                    {business.description}
                  </p>
                </div>
              )}
            </div>
          )}
          {business.categoryName === "Products" && (
            <div className="mt-6 rounded-xl border border-gray-200 bg-gray-50 p-5">
              <div className={`grid grid-cols-1 gap-6 ${business.image_url ? "md:grid-cols-[220px_1fr]" : ""}`}>
                {business.image_url && (
                  <div className="flex justify-center">
                    <img
                      src={business.image_url}
                      alt={`${business.name} product image`}
                      className="max-h-[340px] w-full max-w-[220px] rounded-lg object-contain shadow-sm"
                    />
                  </div>
                )}

                <div>
                  <h2 className="text-xl font-bold text-gray-900">
                    Product Details
                  </h2>

                  <div className="mt-4 space-y-3 text-gray-700">
                    {business.brand && <p><span className="font-semibold">Brand: </span>{business.brand}</p>}
                    {business.product_type && <p><span className="font-semibold">Product Type: </span>{business.product_type}</p>}
                    {business.model_variant && <p><span className="font-semibold">Model/Variant: </span>{business.model_variant}</p>}
                    {business.specifications && <p className="whitespace-pre-wrap"><span className="font-semibold">Specifications: </span>{business.specifications}</p>}
                    {business.manufacturer && <p><span className="font-semibold">Manufacturer: </span>{business.manufacturer}</p>}
                    {business.warranty_expiry && <p><span className="font-semibold">Warranty/Expiry: </span>{business.warranty_expiry}</p>}
                    {business.price !== null && business.price !== undefined && (
                      <p>
                        <span className="font-semibold">Price: </span>
                        Rs. {Number(business.price).toLocaleString("en-IN")}
                      </p>
                    )}
                    {business.country_of_origin && <p><span className="font-semibold">Country of Origin: </span>{business.country_of_origin}</p>}
                    {business.website && (
                      <p>
                        <span className="font-semibold">Official Website: </span>
                        <a
                          href={business.website}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="font-medium text-green-700 hover:underline"
                        >
                          Visit Official Website
                        </a>
                      </p>
                    )}
                  </div>
                </div>
              </div>

              {business.description && (
                <div className="mt-6 border-t border-gray-200 pt-5">
                  <h3 className="text-lg font-bold text-gray-900">
                    About This Product
                  </h3>
                  <p className="mt-3 whitespace-pre-wrap leading-7 text-gray-600">
                    {business.description}
                  </p>
                </div>
              )}
            </div>
          )}
          {business.categoryName !== "Books" && business.categoryName !== "Movies" && business.categoryName !== "Products" && business.location && (
            <p className="mt-3 text-gray-600">
              <MapPin size={16} className="inline mr-1" /> {business.location}
            </p>
          )}

          {business.categoryName !== "Books" && business.categoryName !== "Movies" && business.categoryName !== "Products" && (business.description ||
            business.email ||
            business.phone ||
            business.website ||
            business.facebook_url ||
            business.instagram_url || business.tiktok_url || business.youtube_url || (business.google_maps_url || (business.latitude !== null && business.longitude !== null)) || (business.is_multi_branch && businessLocations.length > 0)) && (
            <div className={`mt-6 grid grid-cols-1 items-start gap-5 ${business.is_multi_branch && businessLocations.length > 0 ? "xl:grid-cols-3" : "md:grid-cols-2"}`}>
              {(business.email || business.phone || business.website ||
                business.facebook_url || business.instagram_url || business.tiktok_url || business.youtube_url || (business.google_maps_url || (business.latitude !== null && business.longitude !== null)) || (business.is_multi_branch && businessLocations.length > 0)) && (
                <div ref={setContactInfoElement} className="order-1 h-fit self-start rounded-xl border border-gray-200 bg-gray-50 p-5">
                  <h2 className="text-lg font-bold text-gray-900">
                    Contact Information
                  </h2>

                  <div className="mt-3 space-y-3">
                    {business.phone && (
                      <p className="text-gray-700">
                        <span className="font-semibold">Phone: </span>
                        <a
                          href={`tel:${business.phone.replace(/[^+\d]/g, "")}`}
                          className="font-medium text-green-700 hover:underline"
                        >
                          {business.phone}
                        </a>
                      </p>
                    )}
                    {business.email && (
                      <p className="text-gray-700">
                        <span className="font-semibold">Email: </span>
                        <a
                          href={`mailto:${business.email}`}
                          className="font-medium text-green-700 hover:underline"
                        >
                          {business.email}
                        </a>
                      </p>
                    )}
                    {business.website && (
                      <p className="text-gray-700">
                        <span className="font-semibold">Website: </span>
                        <a
                          href={business.website}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="font-medium text-green-700 hover:underline"
                        >
                          Visit Official Website
                        </a>
                      </p>
                    )}

                    {getSafeSocialUrl(business.facebook_url, "facebook") && (
                      <p className="text-gray-700">
                        <span className="font-semibold">Facebook: </span>
                        <a
                          href={getSafeSocialUrl(business.facebook_url, "facebook")!}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="font-medium text-green-700 hover:underline"
                        >
                          Visit Facebook Page
                        </a>
                      </p>
                    )}
                    {getSafeSocialUrl(business.instagram_url, "instagram") && (
                      <p className="text-gray-700">
                        <span className="font-semibold">Instagram: </span>
                        <a
                          href={getSafeSocialUrl(business.instagram_url, "instagram")!}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="font-medium text-green-700 hover:underline"
                        >
                          Visit Instagram Page
                        </a>
                      </p>
                    )}

                    {getSafeSocialUrl(business.tiktok_url, "tiktok") && (
                      <p className="text-gray-700">
                        <span className="font-semibold">TikTok: </span>
                        <a
                          href={getSafeSocialUrl(business.tiktok_url, "tiktok")!}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="font-medium text-green-700 hover:underline"
                        >
                          Visit TikTok Profile
                        </a>
                      </p>
                    )}

                    {getSafeSocialUrl(business.youtube_url, "youtube") && (
                      <p className="text-gray-700">
                        <span className="font-semibold">YouTube: </span>
                        <a
                          href={getSafeSocialUrl(business.youtube_url, "youtube")!}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="font-medium text-green-700 hover:underline"
                        >
                          Visit YouTube Channel
                        </a>
                      </p>
                    )}


                    {(business.google_maps_url || (business.latitude !== null && business.longitude !== null)) && (
                      <p className="text-gray-700">
                        <a
                          href={business.google_maps_url || `https://www.google.com/maps?q=${business.latitude},${business.longitude}&z=19`}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="font-medium text-green-700 hover:underline"
                        >
                          Get Directions on Google Maps <ArrowUpRight size={14} className="inline ml-1" />
                        </a>
                      </p>
                    )}
</div>
                </div>
              )}

                            {business.is_multi_branch && businessLocations.length > 0 && (
                <div
                  className="order-3 flex h-[var(--contact-info-height)] min-h-0 flex-col rounded-xl border border-gray-200 bg-gray-50 p-5 xl:order-2"
                  style={{
                    "--contact-info-height": contactInfoHeight
                      ? `${contactInfoHeight}px`
                      : "auto",
                  } as React.CSSProperties}
                >
                  <h2 className="shrink-0 text-lg font-bold text-gray-900">
                    Explore Branches
                  </h2>

                  <input
                    type="text"
                    value={branchSearch}
                    onChange={(e) => setBranchSearch(e.target.value)}
                    placeholder="Search branches/location"
                    className="mt-2 w-full shrink-0 rounded-lg border border-gray-300 bg-white px-3 py-2 text-sm text-gray-900 placeholder:text-gray-500 outline-none focus:border-green-600 focus:ring-2 focus:ring-green-100"
                  />

                  <div className="mt-3 min-h-0 flex-1 space-y-3 overflow-y-auto pr-1">
                    {filteredBranches.length > 0 ? (
                      filteredBranches.map((branch) => {
                        const stats = branchStats[branch.id];
                        const branchAddress = [
                          branch.address,
                          branch.municipality,
                          branch.district,
                          branch.province,
                        ].filter(Boolean).join(", ");

                        const mapsUrl = branch.google_maps_url ||
                          (branch.latitude !== null && branch.longitude !== null
                            ? `https://www.google.com/maps?q=${branch.latitude},${branch.longitude}`
                            : null);

                        return (
                          <div
                            key={branch.id}
                            role="button"
                            tabIndex={0}
                            onClick={() => {
                              setSelectedBranchId(branch.id);
                              reviewSectionRef.current?.scrollIntoView({
                                behavior: "smooth",
                                block: "start",
                              });
                            }}
                            onKeyDown={(e) => {
                              if (e.key === "Enter" || e.key === " ") {
                                e.preventDefault();
                                setSelectedBranchId(branch.id);
                                reviewSectionRef.current?.scrollIntoView({
                                  behavior: "smooth",
                                  block: "start",
                                });
                              }
                            }}
                            className="cursor-pointer rounded-lg border border-gray-200 bg-white p-3 transition hover:border-green-400 hover:bg-green-50/40 focus:outline-none focus:ring-2 focus:ring-green-500"
                          >
                            <h3 className="font-bold text-gray-900">
                              {branch.branch_name || "Unnamed Branch"}
                            </h3>

                            <div className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs">
                              <span className="font-semibold text-amber-600">
                                {stats && stats.totalReviews > 0
                                  ? `${stats.averageRating.toFixed(1)} Average Rating`
                                  : "No ratings yet"}
                              </span>
                              <span className="text-gray-500">
                                {stats?.totalReviews ?? 0} Reviews
                              </span>
                            </div>

                            {branchAddress && (
                              <p className="mt-2 text-xs leading-5 text-gray-600">
                                <span className="font-semibold text-gray-700">Address: </span>
                                {branchAddress}
                              </p>
                            )}

                            {branch.phone && (
                              <p className="mt-1 text-xs text-gray-600">
                                <span className="font-semibold text-gray-700">Phone: </span>
                                <a
                                  href={`tel:${branch.phone.replace(/[^+\d]/g, "")}`}
                                  onClick={(e) => e.stopPropagation()}
                                  className="text-green-700 hover:underline"
                                >
                                  {branch.phone}
                                </a>
                              </p>
                            )}

                            {branch.email && (
                              <p className="mt-1 break-all text-xs text-gray-600">
                                <span className="font-semibold text-gray-700">Email: </span>
                                <a
                                  href={`mailto:${branch.email}`}
                                  onClick={(e) => e.stopPropagation()}
                                  className="text-green-700 hover:underline"
                                >
                                  {branch.email}
                                </a>
                              </p>
                            )}

                            {mapsUrl && (
                              <a
                                href={mapsUrl}
                                target="_blank"
                                rel="noopener noreferrer"
                                onClick={(e) => e.stopPropagation()}
                                className="mt-2 inline-block text-xs font-semibold text-green-700 hover:underline"
                              >
                                Get Directions on Google Maps <ArrowUpRight size={14} className="inline ml-1" />
                              </a>
                            )}

                            <p className="mt-2 border-t border-gray-100 pt-2 text-xs font-medium text-green-700">
                              Select this branch to write a review
                            </p>
                          </div>
                        );
                      })
                    ) : (
                      <p className="rounded-lg bg-white p-4 text-center text-sm text-gray-500">
                        No branches found matching your search.
                      </p>
                    )}
                  </div>
                </div>
              )}

              {business.description && (
                <div
                  className="order-2 flex h-auto min-h-0 flex-col rounded-xl border border-gray-200 bg-gray-50 p-5 xl:h-[var(--contact-info-height)] xl:order-3"
                  style={{
                    "--contact-info-height": contactInfoHeight
                      ? `${contactInfoHeight}px`
                      : "auto",
                  } as React.CSSProperties}
                >
                  <button
                    type="button"
                    onClick={() => setDescriptionExpanded((prev) => !prev)}
                    className="flex w-full shrink-0 items-center justify-between text-left xl:pointer-events-none"
                    aria-expanded={descriptionExpanded}
                  >
                    <h2 className="text-lg font-bold text-gray-900">
                      Company Description
                    </h2>
                    <span className="xl:hidden">
                      {descriptionExpanded ? (
                        <ChevronUp className="h-5 w-5 text-gray-500" />
                      ) : (
                        <ChevronDown className="h-5 w-5 text-gray-500" />
                      )}
                    </span>
                  </button>
                  <div
                    className={`mt-3 min-h-0 flex-1 overflow-y-auto pr-2 max-h-[168px] xl:max-h-none ${
                      descriptionExpanded ? "block" : "hidden xl:block"
                    }`}
                  >
                    <p className="whitespace-pre-wrap leading-7 text-gray-600">
                      {business.description}
                    </p>
                  </div>
                </div>
              )}
            </div>
          )}
        </section>

        <section ref={reviewSectionRef} className="mt-10 scroll-mt-6 rounded-2xl border border-gray-200 bg-white p-6 shadow-sm md:p-8">
          <h2 className="text-2xl font-extrabold text-gray-900">
            Write a Review
          </h2>

          <p className="mt-2 text-gray-500">
            Share your honest experience with {business.name}.
          </p>

          {authLoading ? (
            <p className="mt-6 text-gray-500">
              Checking your login status...
            </p>
          ) : (
            <form
              onSubmit={handleReviewSubmit}
              className="mt-6 space-y-5"
            >
              {business.is_multi_branch && businessLocations.length > 0 && (
                <div>
                  <label
                    htmlFor="reviewLocation"
                    className="block text-sm font-semibold text-gray-700"
                  >
                    Reviewing Experience At
                  </label>
                  <select
                    id="reviewLocation"
                    value={selectedBranchId === null ? "" : String(selectedBranchId)}
                    onChange={(e) =>
                      setSelectedBranchId(
                        e.target.value ? Number(e.target.value) : null
                      )
                    }
                    className="mt-2 w-full rounded-lg border border-gray-300 bg-white px-4 py-3 text-sm text-gray-900 focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-200"
                  >
                    <option value="">Overall Business</option>
                    {businessLocations.map((location) => (
                      <option key={location.id} value={location.id}>
                        {location.branch_name}
                      </option>
                    ))}
                  </select>
                </div>
              )}

              <div>
                <label className="block text-sm font-semibold text-gray-700">
                  Your Rating
                </label>

                <div className="mt-3 flex gap-2">
                  {[1, 2, 3, 4, 5].map((star) => (
                    <button
                      key={star}
                      type="button"
                      onClick={(event) => {
                        const rect = event.currentTarget.getBoundingClientRect();
                        const clickedHalf = event.clientX - rect.left < rect.width / 2;
                        const nextRating = star - (clickedHalf ? 0.5 : 0);
                        setRating(nextRating);

                        if (!reviewTitleManuallyEdited) {
                          setReviewTitle(getAutoReviewTitle(nextRating));
                        }
                      }}
                      aria-label={`Rate ${star - 0.5} or ${star} out of 5 stars`}
                      className="relative h-9 w-9 overflow-hidden rounded-sm bg-gray-300 transition hover:scale-110"
                    >
                      <span className="absolute inset-0 flex items-center justify-center text-xl text-white">
                        {String.fromCodePoint(0x2605)}
                      </span>
                      <span
                        className="absolute inset-y-0 left-0 flex items-center justify-center overflow-hidden text-xl text-white"
                        style={{
                          width:
                            rating >= star
                              ? "100%"
                              : rating >= star - 0.5
                                ? "50%"
                                : "0%",
                          backgroundColor:
                            rating >= 4.5 ? "#00A878" :
                            rating >= 3.5 ? "#73B85A" :
                            rating >= 2.5 ? "#E8B43A" :
                            rating >= 1.5 ? "#E98236" :
                            "#D94B4B",
                        }}
                      >
                        <span className="absolute left-0 flex h-full w-9 items-center justify-center">
                          {String.fromCodePoint(0x2605)}
                        </span>
                      </span>
                    </button>
                  ))}
                </div>

                <p className="mt-2 text-sm text-gray-500">
                  {rating.toFixed(1)} out of 5 stars
                </p>
              </div>

              <div>
                <label
                  htmlFor="reviewTitle"
                  className="mb-2 block text-sm font-semibold text-gray-700"
                >
                  Review Title
                </label>

                <input
                  id="reviewTitle"
                  type="text"
                  required
                  maxLength={150}
                  value={reviewTitle}
                  onChange={(e) => {
                    setReviewTitle(e.target.value);
                    setReviewTitleManuallyEdited(true);
                  }}
                  placeholder="Select your rating to generate a review title"
                  className="w-full rounded-lg border border-gray-300 px-4 py-3 text-gray-900 outline-none focus:border-green-600"
                />
              </div>

              <div>
                <label
                  htmlFor="reviewText"
                  className="mb-2 block text-sm font-semibold text-gray-700"
                >
                  Your Review
                </label>

                <textarea
                  id="reviewText"
                  required
                  minLength={5}
                  maxLength={5000}
                  rows={5}
                  value={reviewText}
                  onChange={(e) => setReviewText(e.target.value)}
                  placeholder="Tell others about your experience..."
                  className="w-full resize-y rounded-lg border border-gray-300 px-4 py-3 text-gray-900 outline-none focus:border-green-600"
                />
              </div>

              {submitError && (
                <p className="rounded-lg bg-red-50 p-3 text-sm text-red-700">
                  {submitError}
                </p>
              )}

              {submitMessage && (
                <p className="rounded-lg bg-green-50 p-3 text-sm text-green-700">
                  {submitMessage}
                </p>
              )}

              <button
                type="submit"
                disabled={submitting}
                className="rounded-lg bg-green-700 px-7 py-3 font-semibold text-white hover:bg-green-800 disabled:cursor-not-allowed disabled:opacity-50"
              >
                {submitting ? "Submitting..." : "Submit Review"}
              </button>
            </form>
          )}
        </section>

        <section id="reviews" className="mt-10">
          <div className="mb-6 flex items-center justify-between">
            <h2 className="text-2xl font-extrabold text-gray-900">
              Customer Reviews
            </h2>
            <span className="text-sm text-gray-500">
              {totalReviews} reviews
            </span>
          </div>

          {reviews.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-gray-300 bg-white p-10 text-center">
              <div className="flex justify-center"><MessageSquare size={40} className="text-gray-400" /></div>
              <h3 className="mt-4 text-xl font-bold text-gray-900">
                No approved reviews yet
              </h3>
              <p className="mt-2 text-gray-500">
                Be the first person to share an experience with this business.
              </p>
            </div>
          ) : (
            <div className="space-y-4">
              {reviews.map((review) => {
                const isReviewReplyActive =
                  activeReplyTarget?.reviewId === review.id &&
                  activeReplyTarget?.parentReplyId === null;

                return (
                  <article
                    key={review.id}
                    className="rounded-xl border border-gray-200 bg-white p-6"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-3">
                      <div className="flex items-center gap-3">
                        {review.avatar_url ? (
                          <img
                            src={review.avatar_url}
                            alt={review.full_name || "Reviewer"}
                            className="h-12 w-12 rounded-full border border-gray-200 object-cover"
                          />
                        ) : (
                          <div className="flex h-12 w-12 items-center justify-center rounded-full bg-green-100 text-xl text-green-700">
                            {review.full_name?.trim()
                              ? review.full_name.trim().charAt(0).toUpperCase()
                              : <UserRound size={20} className="text-gray-400" />}
                          </div>
                        )}

                        <div>
                          <p className="font-bold text-gray-900">
                            {review.full_name || "The Trust Nepal Member"}
                          </p>

                        </div>
                      </div>

                      <div className="flex items-center gap-1.5">
  <div className="flex items-center gap-0.5">
    {[1, 2, 3, 4, 5].map((star) => {
      const fill = Math.max(0, Math.min(100, (review.rating - star + 1) * 100));
      const starColor =
        review.rating >= 4.5 ? "#00A878" :
        review.rating >= 3.5 ? "#73B85A" :
        review.rating >= 2.5 ? "#E8B43A" :
        review.rating >= 1.5 ? "#E98236" :
        "#D94B4B";

      return (
        <span key={star} className="relative flex h-[22px] w-[22px] items-center justify-center overflow-hidden rounded-[2px] bg-gray-200">
          <span className="absolute inset-0 flex items-center justify-center text-base text-white">
            {String.fromCodePoint(0x2605)}
          </span>
          <span className="absolute inset-y-0 left-0 flex items-center justify-center overflow-hidden" style={{ width: `${fill}%`, backgroundColor: starColor }}>
            <span className="flex h-full w-[22px] shrink-0 items-center justify-center text-base text-white">
              {String.fromCodePoint(0x2605)}
            </span>
          </span>
        </span>
      );
    })}
  </div>
  <span className="text-lg font-bold text-gray-900">
    {Number.isInteger(review.rating) ? review.rating : review.rating.toFixed(1)}
  </span>
</div>
                    </div>

                    <h3 className="mt-5 text-lg font-extrabold leading-snug text-gray-900 sm:text-xl">
                      {review.title || "Customer Review"}
                    </h3>

                    {review.review_text && (
                      <p className="mt-4 whitespace-pre-wrap break-words leading-7 text-gray-600">
                        {review.review_text}
                      </p>
                    )}

                                        <p className="mt-3 text-xs font-medium text-gray-500">
                      {review.branch_id
                        ? `Review for ${review.business_branches?.branch_name ?? "Selected Location"}`
                        : "Overall Business Review"}
                    </p>
<p className="mt-4 text-xs text-gray-400">
                      {new Date(review.created_at).toLocaleDateString()}
                    </p>

                    <button
                      type="button"
                      onClick={() => openReplyForm(review.id, null)}
                      className="mt-3 text-sm font-semibold text-green-700 hover:underline"
                    >
                      <Reply size={14} className="inline mr-1" /> Reply
                    </button>

                    {isReviewReplyActive && (
                      <div className="mt-4 space-y-3">
                        {authLoading ? (
                          <p className="text-sm text-gray-500">
                            Checking your login status...
                          </p>
                        ) : userId ? (
                          <>
                            <textarea
                              value={replyDraft}
                              onChange={(e) => setReplyDraft(e.target.value)}
                              maxLength={3000}
                              rows={3}
                              placeholder="Write your reply in Nepali or English..."
                              className="w-full rounded-lg border border-gray-300 px-4 py-3 text-gray-900 outline-none focus:border-green-600"
                            />

                            <div className="flex flex-wrap gap-2">
                              <button
                                type="button"
                                disabled={submittingReply || !replyDraft.trim()}
                                onClick={() =>
                                  handleReplySubmit(review.id, null)
                                }
                                className="rounded-lg bg-green-700 px-5 py-2 text-sm font-semibold text-white hover:bg-green-800 disabled:opacity-50"
                              >
                                {submittingReply ? "Sending..." : "Send Reply"}
                              </button>

                              <button
                                type="button"
                                onClick={() => openReplyForm(review.id, null)}
                                className="rounded-lg border border-gray-300 px-5 py-2 text-sm font-semibold text-gray-600"
                              >
                                Cancel
                              </button>
                            </div>
                          </>
                        ) : (
                          <div className="rounded-lg bg-gray-50 p-4 text-sm text-gray-700">
                            Please login to reply to this review.
                            <Link
                              href="/auth"
                              className="ml-2 font-semibold text-green-700 hover:underline"
                            >
                              Login to Continue
                            </Link>
                          </div>
                        )}
                      </div>
                    )}

                    <ReplyList
                      reviewId={review.id}
                      parentReplyId={null}
                      replies={replies.filter(
                        (reply) => reply.review_id === review.id
                      )}
                      userId={userId}
                      activeTarget={activeReplyTarget}
                      replyDraft={replyDraft}
                      submittingReply={submittingReply}
                      onReplyClick={openReplyForm}
                      onDraftChange={setReplyDraft}
                      onSubmit={handleReplySubmit}
                    />
                  </article>
                );
              })}
            </div>
          )}

          {reviews.length < totalReviews && (
            <div className="mt-8 text-center">
              <button
                type="button"
                onClick={loadMoreReviews}
                disabled={loadingMoreReviews}
                className="rounded-lg border border-green-700 px-7 py-3 font-semibold text-green-700 hover:bg-green-50 disabled:cursor-not-allowed disabled:opacity-50"
              >
                {loadingMoreReviews ? "Loading..." : "Load More Reviews"}
              </button>
            </div>
          )}

          {loadMoreError && (
            <p className="mt-3 text-center text-sm text-red-600">
              {loadMoreError}
            </p>
          )}
          {replyError && (
            <p className="mt-4 rounded-lg bg-red-50 p-3 text-sm text-red-700">
              {replyError}
            </p>
          )}

          {replyMessage && (
            <p className="mt-4 rounded-lg bg-green-50 p-3 text-sm text-green-700">
              {replyMessage}
            </p>
          )}
        </section>

        <div className="mt-10 text-center">
          <Link
            href="/"
            className="font-semibold text-green-700 hover:underline"
          >
            <ArrowLeft size={15} className="inline mr-1" /> Explore more businesses on The Trust Nepal
          </Link>
      {isReportModalOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Report this business"
          onClick={() => setIsReportModalOpen(false)}
          className="fixed inset-0 z-[110] flex items-center justify-center bg-black/60 p-4"
        >
          <div
            onClick={(event) => event.stopPropagation()}
            className="w-full max-w-lg rounded-2xl bg-white p-6 shadow-2xl"
          >
            <div className="mb-5 flex items-start justify-between gap-3">
              <div>
                <h2 className="text-xl font-bold text-gray-900">
                  Report This Business
                </h2>
                <p className="mt-1 text-sm text-gray-600">
                  Help us keep The Trust Nepal accurate and trustworthy.
                </p>
              </div>

              <button
                type="button"
                onClick={() => setIsReportModalOpen(false)}
                aria-label="Close report form"
                className="rounded-full p-2 text-gray-500 hover:bg-gray-100"
              >
                <X size={20} />
              </button>
            </div>

            {reportMessage ? (
              <div className="rounded-xl bg-green-50 p-4 text-sm font-medium text-green-800">
                {reportMessage}
                <button
                  type="button"
                  onClick={() => setIsReportModalOpen(false)}
                  className="mt-4 block rounded-lg bg-green-700 px-4 py-2 font-semibold text-white hover:bg-green-800"
                >
                  Close
                </button>
              </div>
            ) : !userId ? (
              <div className="rounded-xl bg-gray-50 p-4 text-sm text-gray-700">
                Please login to report this business.
                <Link
                  href="/auth"
                  className="ml-2 font-semibold text-green-700 hover:underline"
                >
                  Login to Continue
                </Link>
              </div>
            ) : (
              <form onSubmit={handleBusinessReportSubmit} className="space-y-4">
                <div>
                  <label
                    htmlFor="business-report-reason"
                    className="mb-2 block text-sm font-semibold text-gray-800"
                  >
                    Reason for Report
                  </label>

                  <select
                    id="business-report-reason"
                    value={reportReason}
                    onChange={(event) => setReportReason(event.target.value)}
                    required
                    className="w-full rounded-lg border border-gray-300 bg-white px-3 py-3 text-sm text-gray-900 outline-none focus:border-green-600 focus:ring-2 focus:ring-green-100"
                  >
                    <option value="fake_or_misleading">Fake or misleading business</option>
                    <option value="incorrect_information">Incorrect business information</option>
                    <option value="permanently_closed">Business permanently closed</option>
                    <option value="fraud_or_scam">Fraud or scam</option>
                    <option value="inappropriate_content">Inappropriate content</option>
                    <option value="other">Other</option>
                  </select>
                </div>

                <div>
                  <label
                    htmlFor="business-report-details"
                    className="mb-2 block text-sm font-semibold text-gray-800"
                  >
                    Additional Details (Optional)
                  </label>

                  <textarea
                    id="business-report-details"
                    value={reportDetails}
                    onChange={(event) => setReportDetails(event.target.value)}
                    maxLength={2000}
                    rows={4}
                    placeholder="Please explain the issue..."
                    className="w-full resize-y rounded-lg border border-gray-300 bg-white px-3 py-3 text-sm text-gray-900 outline-none placeholder:text-gray-400 focus:border-green-600 focus:ring-2 focus:ring-green-100"
                  />

                  <p className="mt-1 text-right text-xs text-gray-500">
                    {reportDetails.length}/2000
                  </p>
                </div>

                {reportError && (
                  <p className="rounded-lg bg-red-50 p-3 text-sm text-red-700">
                    {reportError}
                  </p>
                )}

                <div className="flex justify-end gap-3">
                  <button
                    type="button"
                    onClick={() => setIsReportModalOpen(false)}
                    className="rounded-lg border border-gray-300 px-4 py-2.5 text-sm font-semibold text-gray-700 hover:bg-gray-50"
                  >
                    Cancel
                  </button>

                  <button
                    type="submit"
                    disabled={reportSubmitting}
                    className="rounded-lg bg-green-700 px-5 py-2.5 text-sm font-semibold text-white hover:bg-green-800 disabled:cursor-not-allowed disabled:opacity-50"
                  >
                    {reportSubmitting ? "Submitting..." : "Submit Report"}
                  </button>
                </div>
              </form>
            )}
          </div>
        </div>
      )}

      {lightboxImage && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label={lightboxImage.alt}
          onClick={() => {
            setLightboxImage(null);
            setLightboxZoom(1);
          }}
          className="fixed inset-0 z-[100] flex items-center justify-center bg-black/90 p-3"
        >
          <div
            className="fixed right-3 top-3 z-[110] flex max-w-[calc(100vw-1.5rem)] items-center gap-2 rounded-2xl border border-white/20 bg-gray-950/90 p-2 shadow-2xl backdrop-blur"
            onClick={(event) => event.stopPropagation()}
          >
            <button
              type="button"
              onClick={() => setLightboxZoom((zoom) => Math.max(1, zoom - 0.5))}
              disabled={lightboxZoom <= 1}
              className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-white text-gray-900 shadow-md transition hover:bg-gray-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-green-500 disabled:cursor-not-allowed disabled:opacity-40"
              aria-label="Zoom out"
              title="Zoom out"
            >
              <ZoomOut size={21} strokeWidth={2.5} />
            </button>
            <button
              type="button"
              onClick={() => setLightboxZoom((zoom) => Math.min(3, zoom + 0.5))}
              disabled={lightboxZoom >= 3}
              className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-white text-gray-900 shadow-md transition hover:bg-gray-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-green-500 disabled:cursor-not-allowed disabled:opacity-40"
              aria-label="Zoom in"
              title="Zoom in"
            >
              <ZoomIn size={21} strokeWidth={2.5} />
            </button>
            <button
              type="button"
              onClick={() => setLightboxZoom(1)}
              className="flex h-11 shrink-0 items-center justify-center gap-1.5 rounded-xl bg-white px-3 text-sm font-semibold text-gray-900 shadow-md transition hover:bg-gray-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-green-500"
              title="Reset zoom"
            >
              <RotateCcw size={16} />
              Reset
            </button>
            <button
              type="button"
              onClick={() => {
                setLightboxImage(null);
                setLightboxZoom(1);
              }}
              className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-red-500 text-white shadow-md transition hover:bg-red-600 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white"
              aria-label="Close image"
              title="Close image"
            >
              <X size={21} strokeWidth={2.5} />
            </button>
          </div>

          <div
            className="absolute inset-0 overflow-auto px-3 pb-6 pt-20"
            onClick={(event) => event.stopPropagation()}
          >
            <img
              src={lightboxImage.src}
              alt={lightboxImage.alt}
              className="mx-auto object-contain"
              style={{
                width: `${80 * lightboxZoom}vw`,
                height: `${75 * lightboxZoom}vh`,
              }}
            />
          </div>
        </div>
      )}
        </div>
      </div>
    </main>
  );
}
