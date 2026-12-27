"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { supabase } from "../../lib/supabase";
import BusinessBranchManager from "./branch-manager";
import BusinessAnalytics from "./analytics";
import BusinessTeamManager from "./team-manager";

type Business = {
  id: number;
  name: string;
  slug: string;
  location: string | null;
};

type Membership = {
  id: number;
  business_id: number;
  role: "owner" | "branch_manager" | "review_responder";
  is_active: boolean;
  businesses: Business | Business[] | null;
};

type BranchAssignment = {
  id: number;
  membership_id: number;
  branch_id: number;
};

type CustomerReview = {
  id: number;
  user_id: string;
  business_id: number;
  branch_id: number | null;
  rating: number;
  title: string | null;
  review_text: string;
  created_at: string | null;
  customer_name: string;
  branch_name: string;
};

type OwnReply = {
  id: number;
  review_id: number;
  reply_text: string;
  created_at: string | null;
  rating: number;
  review_title: string | null;
  review_text: string;
  review_date: string | null;
  customer_name: string;
  branch_name: string;
  responder_name: string;
};

function getBusiness(
  value: Business | Business[] | null
): Business | null {
  if (!value) return null;
  return Array.isArray(value) ? value[0] ?? null : value;
}

function roleLabel(role: string) {
  switch (role) {
    case "owner":
      return "Business Owner";
    case "branch_manager":
      return "Branch Manager";
    case "review_responder":
      return "Review Responder";
    default:
      return role;
  }
}

function formatDate(value: string | null) {
  if (!value) return "Date unavailable";

  return new Date(value).toLocaleDateString("en-GB", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  });
}

function Stars({ rating }: { rating: number }) {
  return (
    <span className="tracking-wide text-amber-500" aria-label={`${rating} out of 5 stars`}>
        {String.fromCodePoint(0x2605).repeat(Math.max(0, Math.min(5, Math.round(rating))))}
      <span className="text-gray-300">
        {String.fromCodePoint(0x2605).repeat(5 - Math.max(0, Math.min(5, Math.round(rating))))}
      </span>
      <span className="ml-2 text-sm font-semibold text-gray-700">
        {Number(rating).toFixed(1)}
      </span>
    </span>
  );
}

async function createReviewShareImage(
  businessName: string,
  businessLocation: string | null,
  reviews: CustomerReview[]
): Promise<Blob> {
  const logo = new Image();
  logo.src = "/the-trust-nepal-official.webp";

  try {
    await logo.decode();
  } catch {
    throw new Error("The Trust Nepal official seal logo could not be loaded.");
  }

  const canvas = document.createElement("canvas");
  const width = 1080;

  const headerHeight = 190;
  const footerHeight = 190;
  const reviewCount = reviews.length;

  const reviewHeight =
    reviewCount === 0
      ? 0
      : Math.max(
          190,
          Math.min(
            420,
            Math.floor((1350 - headerHeight - footerHeight) / reviewCount)
          )
        );

  canvas.width = width;
  canvas.height = headerHeight + reviewCount * reviewHeight + footerHeight;

  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("Unable to create share image.");

  ctx.fillStyle = "#f3faf5";
  ctx.fillRect(0, 0, canvas.width, canvas.height);

  // HEADER: Business name + selected review summary
  ctx.fillStyle = "#14532d";
  ctx.fillRect(0, 0, width, headerHeight);

  ctx.textAlign = "center";
  ctx.textBaseline = "alphabetic";

  const displayBusinessName = businessName.trim() || "Business";

  let businessFontSize = 49;
  ctx.font = `bold ${businessFontSize}px Arial`;

  while (
    ctx.measureText(displayBusinessName).width > width - 120 &&
    businessFontSize > 30
  ) {
    businessFontSize -= 2;
    ctx.font = `bold ${businessFontSize}px Arial`;
  }

  ctx.fillStyle = "#ffffff";
  ctx.fillText(displayBusinessName, width / 2, 78);

  // Main business address (primary business location)
  const displayBusinessLocation = (businessLocation || "").trim();

  if (displayBusinessLocation) {
    ctx.font = "22px Arial";
    ctx.fillStyle = "#dcfce7";

    let addressText = displayBusinessLocation;

    while (
      ctx.measureText(addressText).width > width - 140 &&
      addressText.length > 8
    ) {
      addressText = `${addressText.slice(0, -4)}...`;
    }

    ctx.fillText(addressText, width / 2, 132);
  }

  const averageRating =
    reviewCount > 0
      ? reviews.reduce((sum, review) => {
          const rating = Number(review.rating);
          return sum + (Number.isFinite(rating) ? rating : 0);
        }, 0) / reviewCount
      : 0;

  ctx.font = "bold 27px Arial";
  ctx.fillStyle = "#dcfce7";



  // REVIEW CARDS
  ctx.textAlign = "left";

  for (let index = 0; index < reviewCount; index++) {
    const review = reviews[index];
    const cardTop = headerHeight + index * reviewHeight;
    const cardX = 45;
    const cardY = cardTop + 9;
    const cardWidth = width - 90;
    const cardBottomPadding = 9;
    const cardHeight = reviewHeight - 18;

    // Card background
    ctx.fillStyle = "#ffffff";
    ctx.fillRect(cardX, cardY, cardWidth, cardHeight);

    // Subtle separator
    if (index > 0) {
      ctx.fillStyle = "#d1e7d7";
      ctx.fillRect(65, cardY, cardWidth - 40, 2);
    }

    // Reviewer initials
    const reviewerName = (review.customer_name || "Customer").trim();
    const nameParts = reviewerName.split(/\s+/).filter(Boolean);

    const initials =
      nameParts.length >= 2
        ? `${nameParts[0][0]}${nameParts[nameParts.length - 1][0]}`
        : reviewerName.slice(0, 2);

    const avatarX = 82;
    const avatarY = cardY + 45;

    ctx.beginPath();
    ctx.arc(avatarX, avatarY, 27, 0, Math.PI * 2);
    ctx.fillStyle = "#dcfce7";
    ctx.fill();

    ctx.fillStyle = "#166534";
    ctx.font = "bold 21px Arial";
    ctx.textAlign = "center";
    ctx.fillText(initials.toUpperCase(), avatarX, avatarY + 7);

    // Reviewer name
    ctx.textAlign = "left";
    ctx.fillStyle = "#14532d";
    ctx.font = "bold 25px Arial";

    let displayReviewerName = reviewerName;
    while (
      ctx.measureText(displayReviewerName).width > 570 &&
      displayReviewerName.length > 5
    ) {
      displayReviewerName = `${displayReviewerName.slice(0, -4)}...`;
    }

    ctx.fillText(displayReviewerName, 127, cardY + 43);

    // Show the actual branch for branch-specific reviews only
    const displayBranchName =
      review.branch_id !== null &&
      review.branch_name &&
      review.branch_name !== "Overall Business Review"
        ? review.branch_name.trim()
        : "";

    if (displayBranchName) {
      ctx.save();
      ctx.font = "bold 17px Arial";

      let branchLabel = displayBranchName;

      while (
        ctx.measureText(branchLabel).width > 285 &&
        branchLabel.length > 8
      ) {
        branchLabel = `${branchLabel.slice(0, -4)}...`;
      }

      const branchLabelWidth = ctx.measureText(branchLabel).width + 28;
      const branchLabelRight = cardX + cardWidth - 32;
      const branchLabelLeft = branchLabelRight - branchLabelWidth;

      ctx.fillStyle = "#dcfce7";
      ctx.fillRect(branchLabelLeft, cardY + 24, branchLabelWidth, 34);

      ctx.fillStyle = "#166534";
      ctx.textAlign = "center";
      ctx.fillText(
        branchLabel,
        branchLabelLeft + branchLabelWidth / 2,
        cardY + 47
      );

      ctx.restore();
    }

    // Actual review submission date
    let displayDate = "Date unavailable";

    if (review.created_at) {
      const parsedDate = new Date(review.created_at);

      if (!Number.isNaN(parsedDate.getTime())) {
        displayDate = new Intl.DateTimeFormat("en", {
          day: "numeric",
          month: "short",
          year: "numeric",
        }).format(parsedDate);
      }
    }

    ctx.fillStyle = "#64748b";
    ctx.font = "19px Arial";
    ctx.fillText(displayDate, 127, cardY + 72);

    // Rating with accurate half-star support
    const rawRating = Number(review.rating);
    const rating = Number.isFinite(rawRating)
      ? Math.max(0, Math.min(5, rawRating))
      : 0;

    const starX = 82;
    const starY = cardY + 111;
    const starSize = 31;
    const starGap = 8;

    ctx.font = `bold ${starSize}px Arial`;
    ctx.textAlign = "left";

    for (let starIndex = 0; starIndex < 5; starIndex++) {
      const x = starX + starIndex * (starSize + starGap);
      const fraction = Math.max(
        0,
        Math.min(1, rating - starIndex)
      );

      // Empty star
      ctx.fillStyle = "#d1d5db";
      ctx.fillText(String.fromCodePoint(0x2605), x, starY);

      // Filled portion, including half stars
      if (fraction > 0) {
        ctx.save();
        ctx.beginPath();
        ctx.rect(x, starY - starSize, starSize * fraction, starSize + 8);
        ctx.clip();

        ctx.fillStyle = "#d97706";
        ctx.fillText(String.fromCodePoint(0x2605), x, starY);
        ctx.restore();
      }
    }

    ctx.fillStyle = "#92400e";
    ctx.font = "bold 22px Arial";
    ctx.fillText(`${rating.toFixed(1)}/5`, 280, starY);

    // Review text: maximum 3 lines with ellipsis
    const reviewText = (review.review_text || "").trim();
    const words = reviewText.split(/\s+/).filter(Boolean);

    ctx.fillStyle = "#1f2937";
    ctx.font = "23px Arial";

    const textX = 82;
    const textWidth = width - 165;
    const lineHeight = 29;

    const availableTextHeight = Math.max(
      lineHeight,
      cardHeight - 137 - cardBottomPadding
    );

    const maxLines = Math.min(
      3,
      Math.max(1, Math.floor(availableTextHeight / lineHeight))
    );

    const lines: string[] = [];
    let currentLine = "";
    let wordIndex = 0;

    for (; wordIndex < words.length; wordIndex++) {
      const word = words[wordIndex];
      const candidate = currentLine
        ? `${currentLine} ${word}`
        : word;

      if (ctx.measureText(candidate).width <= textWidth) {
        currentLine = candidate;
      } else {
        if (currentLine) {
          lines.push(currentLine);
        }

        currentLine = word;

        if (lines.length >= maxLines) {
          break;
        }
      }
    }

    if (currentLine && lines.length < maxLines) {
      lines.push(currentLine);
    }

    const hasMoreText =
      wordIndex < words.length ||
      (lines.length === maxLines && wordIndex < words.length);

    if (hasMoreText && lines.length > 0) {
      let lastLine = lines[lines.length - 1];

      while (
        lastLine.length > 0 &&
        ctx.measureText(`${lastLine}...`).width > textWidth
      ) {
        lastLine = lastLine.slice(0, -1);
      }

      lines[lines.length - 1] = `${lastLine.trimEnd()}...`;
    }

    const textStartY = cardY + 151;

    lines.forEach((line, lineIndex) => {
      ctx.fillText(
        line,
        textX,
        textStartY + lineIndex * lineHeight
      );
    });
  }

  // FOOTER: Official TrustNepal seal and simple branding
  const footerTop = headerHeight + reviewCount * reviewHeight;

  ctx.fillStyle = "#14532d";
  ctx.fillRect(0, footerTop, width, footerHeight);

  // Official circular seal
  ctx.drawImage(logo, 105, footerTop + 22, 116, 116);

  // TrustNepal name and slogan
  ctx.textAlign = "left";
  ctx.fillStyle = "#ffffff";
  ctx.font = "bold 45px Arial";
  ctx.fillText("The Trust Nepal", 250, footerTop + 76);

  ctx.fillStyle = "#dcfce7";
  ctx.font = "24px Arial";
  ctx.fillText("Nepal's Trusted Review Platform", 250, footerTop + 113);

  // Website CTA
  ctx.textAlign = "center";
  ctx.fillStyle = "#ffffff";
  ctx.font = "bold 24px Arial";
  ctx.fillText(
    "Read more reviews at thetrustnepal.com",
    width / 2,
    footerTop + 168
  );

  return new Promise((resolve, reject) => {
    canvas.toBlob((blob) => {
      if (blob) resolve(blob);
      else reject(new Error("Could not generate the share image."));
    }, "image/png");
  });
}

export default function BusinessDashboardPage() {
  const router = useRouter();

  const [loading, setLoading] = useState(true);
  const [userEmail, setUserEmail] = useState("");
  const [userId, setUserId] = useState("");
  const [memberships, setMemberships] = useState<Membership[]>([]);
  const [assignments, setAssignments] = useState<BranchAssignment[]>([]);
  const [selectedId, setSelectedId] = useState<number | null>(null);
  const [error, setError] = useState("");

  const [reviews, setReviews] = useState<CustomerReview[]>([]);
  const [ownReplies, setOwnReplies] = useState<OwnReply[]>([]);
  const [reviewsLoading, setReviewsLoading] = useState(false);
  const [reviewsError, setReviewsError] = useState("");
  const [selectedReviewIds, setSelectedReviewIds] = useState<number[]>([]);
  const [selectionMessage, setSelectionMessage] = useState("");
  const [shareLoading, setShareLoading] = useState(false);
  const [shareMessage, setShareMessage] = useState("");

  const [activeTab, setActiveTab] = useState<
    "Customer Reviews" | "Review Replies" | "Branch Management" | "Business Analytics" | "Team Management"
  >("Customer Reviews");

  const [replyDrafts, setReplyDrafts] = useState<Record<number, string>>({});
  const [replySavingId, setReplySavingId] = useState<number | null>(null);
  const [replyErrors, setReplyErrors] = useState<Record<number, string>>({});
  const [replySuccess, setReplySuccess] = useState<Record<number, string>>({});

  useEffect(() => {
    let active = true;

    async function loadDashboard() {
      try {
        const {
          data: { user },
          error: authError,
        } = await supabase.auth.getUser();

        if (authError) throw authError;

        if (!user) {
          router.replace("/auth?next=/business-dashboard");
          return;
        }

        if (!active) return;

        setUserEmail(user.email ?? "");
        setUserId(user.id);

        const { data: membershipData, error: membershipError } =
          await supabase
            .from("business_memberships")
            .select(
              "id, business_id, role, is_active, businesses(id, name, slug, location)"
            )
            .eq("user_id", user.id)
            .eq("is_active", true)
            .order("created_at", { ascending: true });

        if (membershipError) throw membershipError;

        const activeMemberships = (membershipData ?? []) as Membership[];

        if (!active) return;

        setMemberships(activeMemberships);

        if (activeMemberships.length > 0) {
          setSelectedId(activeMemberships[0].id);

          const membershipIds = activeMemberships.map(
            (membership) => membership.id
          );

          const { data: branchData, error: branchError } =
            await supabase
              .from("business_membership_branches")
              .select("id, membership_id, branch_id")
              .in("membership_id", membershipIds);

          if (branchError) throw branchError;

          if (!active) return;

          setAssignments((branchData ?? []) as BranchAssignment[]);
        }
      } catch (err) {
        console.error("Business Dashboard Error:", err);

        if (active) {
          setError(
            err instanceof Error
              ? err.message
              : "Unable to load your business dashboard."
          );
        }
      } finally {
        if (active) setLoading(false);
      }
    }

    loadDashboard();

    return () => {
      active = false;
    };
  }, [router]);

  const selectedMembership =
    memberships.find((item) => item.id === selectedId) ?? null;

  const selectedBusiness = selectedMembership
    ? getBusiness(selectedMembership.businesses)
    : null;

  const assignedBranchIds = selectedMembership
    ? assignments
        .filter((item) => item.membership_id === selectedMembership.id)
        .map((item) => item.branch_id)
    : [];

  const assignedBranchCount = selectedMembership
    ? assignedBranchIds.length
    : 0;

  const canManageReviews =
    selectedMembership?.role === "owner" ||
    selectedMembership?.role === "branch_manager";

  useEffect(() => {
    let active = true;

    async function loadReviewSections() {
      if (!selectedMembership || !selectedBusiness || !userId) return;

      setReviewsLoading(true);
      setReviewsError("");
      setReviews([]);
      setOwnReplies([]);
      setSelectedReviewIds([]);
      setSelectionMessage("");
      setShareMessage("");

      try {
        const role = selectedMembership.role;
        const canViewCustomerReviews =
          role === "owner" ||
          role === "branch_manager" ||
          role === "review_responder";

        let visibleReviews: CustomerReview[] = [];

        if (canViewCustomerReviews) {
          let reviewQuery = supabase
            .from("reviews")
            .select(
              "id, user_id, business_id, branch_id, rating, title, review_text, created_at"
            )
            .eq("business_id", selectedBusiness.id)
            .eq("status", "approved")
            .order("created_at", { ascending: false });

          if (role === "branch_manager") {
            if (assignedBranchIds.length === 0) {
              reviewQuery = reviewQuery.eq("branch_id", -1);
            } else {
              reviewQuery = reviewQuery.in("branch_id", assignedBranchIds);
            }
          }

          const { data: reviewData, error: reviewError } =
            await reviewQuery;

          if (reviewError) throw reviewError;

          const rawReviews = reviewData ?? [];
          const customerIds = [
            ...new Set(rawReviews.map((review) => review.user_id)),
          ];
          const branchIds = [
            ...new Set(
              rawReviews
                .map((review) => review.branch_id)
                .filter((id): id is number => id !== null)
            ),
          ];

          const [profileResult, branchResult] = await Promise.all([
            customerIds.length
              ? supabase
                  .from("public_profiles")
                  .select("user_id, full_name")
                  .in("user_id", customerIds)
              : Promise.resolve({ data: [], error: null }),
            branchIds.length
              ? supabase
                  .from("business_branches")
                  .select("id, branch_name")
                  .in("id", branchIds)
              : Promise.resolve({ data: [], error: null }),
          ]);

          if (profileResult.error) throw profileResult.error;
          if (branchResult.error) throw branchResult.error;

          const profileMap = new Map(
            (profileResult.data ?? []).map((profile) => [
              profile.user_id,
              profile.full_name,
            ])
          );

          const branchMap = new Map(
            (branchResult.data ?? []).map((branch) => [
              branch.id,
              branch.branch_name,
            ])
          );

          visibleReviews = rawReviews.map((review) => ({
            ...review,
            rating: Number(review.rating),
            customer_name:
              profileMap.get(review.user_id) || "The Trust Nepal Customer",
            branch_name: review.branch_id
              ? branchMap.get(review.branch_id) || "Business Branch"
              : "Overall Business Review",
          }));

          if (!active) return;
          setReviews(visibleReviews);
        }

        // Load all replies for the selected business, including team replies.
        // Also retain this account's older replies where business_id is NULL.
        const [businessReplyResult, legacyReplyResult] = await Promise.all([
          supabase
            .from("review_replies")
            .select("id, review_id, user_id, reply_text, created_at, business_id")
            .eq("business_id", selectedBusiness.id)
            .order("created_at", { ascending: false }),
          supabase
            .from("review_replies")
            .select("id, review_id, user_id, reply_text, created_at, business_id")
            .eq("user_id", userId)
            .is("business_id", null)
            .order("created_at", { ascending: false }),
        ]);

        if (businessReplyResult.error) throw businessReplyResult.error;
        if (legacyReplyResult.error) throw legacyReplyResult.error;

        const replies = Array.from(
          new Map(
            [
              ...(businessReplyResult.data ?? []),
              ...(legacyReplyResult.data ?? []),
            ].map((reply) => [reply.id, reply])
          ).values()
        );
        const replyReviewIds = [
          ...new Set(replies.map((reply) => reply.review_id)),
        ];

        if (replyReviewIds.length > 0) {
          let ownReviewQuery = supabase
            .from("reviews")
            .select(
              "id, user_id, rating, title, review_text, created_at, branch_id"
            )
            .eq("business_id", selectedBusiness.id)
            .eq("status", "approved")
            .in("id", replyReviewIds);

          if (role === "branch_manager") {
            if (assignedBranchIds.length === 0) {
              ownReviewQuery = ownReviewQuery.eq("branch_id", -1);
            } else {
              ownReviewQuery = ownReviewQuery.in(
                "branch_id",
                assignedBranchIds
              );
            }
          }

          const { data: ownReviewData, error: ownReviewError } =
            await ownReviewQuery;

          if (ownReviewError) throw ownReviewError;

          const ownReviews = ownReviewData ?? [];
          const reviewerIds = [
            ...new Set(ownReviews.map((review) => review.user_id)),
          ];
          const responderIds = [
            ...new Set(replies.map((reply) => reply.user_id)),
          ];
          const ownBranchIds = [
            ...new Set(
              ownReviews
                .map((review) => review.branch_id)
                .filter((id): id is number => id !== null)
            ),
          ];

          const [reviewerResult, responderResult, ownBranchResult] = await Promise.all([
            reviewerIds.length
              ? supabase
                  .from("public_profiles")
                  .select("user_id, full_name")
                  .in("user_id", reviewerIds)
              : Promise.resolve({ data: [], error: null }),
            responderIds.length
              ? supabase
                  .from("public_profiles")
                  .select("user_id, full_name")
                  .in("user_id", responderIds)
              : Promise.resolve({ data: [], error: null }),
            ownBranchIds.length
              ? supabase
                  .from("business_branches")
                  .select("id, branch_name")
                  .in("id", ownBranchIds)
              : Promise.resolve({ data: [], error: null }),
          ]);

          if (reviewerResult.error) throw reviewerResult.error;
          if (responderResult.error) throw responderResult.error;
          if (ownBranchResult.error) throw ownBranchResult.error;

          const responderMap = new Map(
            (responderResult.data ?? []).map((profile) => [
              profile.user_id,
              profile.full_name,
            ])
          );

          const reviewerMap = new Map(
            (reviewerResult.data ?? []).map((profile) => [
              profile.user_id,
              profile.full_name,
            ])
          );

          const ownBranchMap = new Map(
            (ownBranchResult.data ?? []).map((branch) => [
              branch.id,
              branch.branch_name,
            ])
          );

          const ownReviewMap = new Map(
            ownReviews.map((review) => [review.id, review])
          );

          const mappedReplies: OwnReply[] = replies
            .filter((reply) => ownReviewMap.has(reply.review_id))
            .map((reply) => {
              const review = ownReviewMap.get(reply.review_id)!;

              return {
                id: reply.id,
                review_id: reply.review_id,
                reply_text: reply.reply_text,
                created_at: reply.created_at,
                rating: Number(review.rating),
                review_title: review.title,
                review_text: review.review_text,
                review_date: review.created_at,
                customer_name:
                  reviewerMap.get(review.user_id) || "The Trust Nepal Customer",
                branch_name: review.branch_id
                  ? ownBranchMap.get(review.branch_id) || "Business Branch"
                  : "Overall Business Review",
                responder_name:
                  responderMap.get(reply.user_id) || "Business Team Member",
              };
            });

          if (!active) return;
          setOwnReplies(mappedReplies);
        } else if (active) {
          setOwnReplies([]);
        }
      } catch (err) {
        console.error("Business Review Sections Error:", err);

        if (active) {
          setReviewsError(
            err instanceof Error
              ? err.message
              : "Unable to load reviews and replies."
          );
        }
      } finally {
        if (active) setReviewsLoading(false);
      }
    }

    loadReviewSections();

    return () => {
      active = false;
    };
  }, [
    selectedId,
    selectedMembership?.business_id,
    selectedMembership?.role,
    selectedBusiness?.id,
    userId,
    assignedBranchIds.join(","),
  ]);

  async function submitBusinessReply(review: CustomerReview) {
    const replyText = (replyDrafts[review.id] ?? "").trim();

    if (!selectedMembership || !selectedBusiness || !userId) return;

    if (!replyText) {
      setReplyErrors((current) => ({
        ...current,
        [review.id]: "Please enter a reply.",
      }));
      return;
    }

    setReplySavingId(review.id);

    setReplyErrors((current) => ({
      ...current,
      [review.id]: "",
    }));

    setReplySuccess((current) => ({
      ...current,
      [review.id]: "",
    }));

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
          review_id: review.id,
          business_id: selectedBusiness.id,
          parent_reply_id: null,
          reply_text: replyText,
        }),
      });

      const result = (await response.json()) as {
        success?: boolean;
        decision?: string;
        error?: string;
      };

      if (!response.ok || !result.success) {
        throw new Error(result.error || "Unable to submit your business reply.");
      }

      setReplyDrafts((current) => ({
        ...current,
        [review.id]: "",
      }));

      if (result.decision === "auto_approved") {
        window.location.reload();

        setReplySuccess((current) => ({
          ...current,
          [review.id]: "Your business reply has been AI-approved and posted.",
        }));
      } else if (result.decision === "held_for_review") {
        setReplySuccess((current) => ({
          ...current,
          [review.id]: "Your business reply has been submitted and is waiting for moderator review.",
        }));
      } else {
        setReplySuccess((current) => ({
          ...current,
          [review.id]: "Your business reply has been submitted and is waiting for moderation.",
        }));
      }
    } catch (err) {
      setReplyErrors((current) => ({
        ...current,
        [review.id]:
          err instanceof Error
            ? err.message
            : "Unable to submit your reply.",
      }));
    } finally {
      setReplySavingId(null);
    }
  }

  function toggleReviewSelection(reviewId: number) {
    setSelectionMessage("");
    setShareMessage("");

    setSelectedReviewIds((current) => {
      if (current.includes(reviewId)) {
        return current.filter((id) => id !== reviewId);
      }

      if (current.length >= 5) {
        setSelectionMessage(
          "You can select only 5 reviews at a time. Please deselect one review to select another."
        );
        return current;
      }

      return [...current, reviewId];
    });
  }

  const selectedReviews = reviews.filter((review) =>
    selectedReviewIds.includes(review.id)
  );

  async function downloadShareImage() {
    if (!selectedBusiness || selectedReviews.length === 0) return;

    setShareLoading(true);
    setShareMessage("");

    try {
      const blob = await createReviewShareImage(selectedBusiness.name, selectedBusiness.location, selectedReviews);

      const url = URL.createObjectURL(blob);
      const link = document.createElement("a");
      link.href = url;
      link.download = "the-trust-nepal-customer-reviews.png";
      document.body.appendChild(link);
      link.click();
      link.remove();
      URL.revokeObjectURL(url);

      setShareMessage("Your review image from The Trust Nepal has been downloaded.");
    } catch (err) {
      setShareMessage(
        err instanceof Error ? err.message : "Image download failed."
      );
    } finally {
      setShareLoading(false);
    }
  }

  async function shareReviews() {
    if (!selectedBusiness || selectedReviews.length === 0) return;

    setShareLoading(true);
    setShareMessage("");

    try {
      const blob = await createReviewShareImage(selectedBusiness.name, selectedBusiness.location, selectedReviews);

      const file = new File(
        [blob],
        "the-trust-nepal-customer-reviews.png",
        { type: "image/png" }
      );

      const shareUrl = `https://thetrustnepal.com/business/${selectedBusiness.slug}#reviews`;

      if (
        typeof navigator.share === "function" &&
        typeof navigator.canShare === "function" &&
        navigator.canShare({ files: [file] })
      ) {
        await navigator.share({
          title: `${selectedBusiness.name} - The Trust Nepal Reviews`,
          text: `Customer reviews shared from The Trust Nepal. ${shareUrl}`,
          files: [file],
        });

        setShareMessage("Share window opened successfully.");
      } else {
        await downloadShareImage();
        setShareMessage(
          "Image downloaded. You can now upload it to Facebook, Instagram or TikTok."
        );
      }
    } catch (err) {
      if (err instanceof Error && err.name === "AbortError") {
        setShareMessage("Sharing was cancelled.");
      } else {
        setShareMessage(
          err instanceof Error ? err.message : "Unable to share reviews."
        );
      }
    } finally {
      setShareLoading(false);
    }
  }

  async function copyBusinessLink() {
    if (!selectedBusiness) return;

    const shareUrl = `https://thetrustnepal.com/business/${selectedBusiness.slug}#reviews`;

    try {
      await navigator.clipboard.writeText(shareUrl);
      setShareMessage("Business profile link copied.");
    } catch {
      setShareMessage("Could not copy the link. Please copy it from the address bar.");
    }
  }

  function openFacebookShare() {
    if (!selectedBusiness) return;

    const shareUrl = `https://thetrustnepal.com/business/${selectedBusiness.slug}#reviews`;
    window.open(
      `https://www.facebook.com/sharer/sharer.php?u=${encodeURIComponent(shareUrl)}`,
      "_blank",
      "noopener,noreferrer"
    );
  }

  async function logout() {
    await supabase.auth.signOut();
    router.replace("/auth");
  }

  if (loading) {
    return (
      <main className="flex min-h-screen items-center justify-center bg-gray-50">
        <p className="text-gray-600">Loading Business Dashboard...</p>
      </main>
    );
  }

  return (
    <main className="min-h-screen bg-gray-50">
      <header className="border-b bg-white">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-4 px-5 py-5">
          <div>
            <Link href="/" className="text-xl font-bold">
              <span className="text-[#003893]">THE </span><span className="text-[#DC143C]">TRUST </span><span className="text-[#003893]">NEPAL</span>
            </Link>
            <p className="mt-1 text-sm text-gray-500">Business Dashboard</p>
          </div>

          <div className="flex items-center gap-4">
            <span className="hidden text-sm text-gray-600 sm:block">
              {userEmail}
            </span>

            <Link
              href="/profile"
              className="rounded-lg border border-green-200 px-4 py-2 text-sm font-semibold text-green-700 hover:bg-green-50"
            >
              Personal Dashboard
            </Link>

            <button
              onClick={logout}
              className="rounded-lg border border-gray-300 px-4 py-2 text-sm font-semibold text-gray-700 hover:bg-gray-100"
            >
              Logout
            </button>
          </div>
        </div>
      </header>

      <div className="mx-auto max-w-7xl px-5 py-8">
        <div className="mb-8">
          <h1 className="text-2xl font-bold text-gray-900">
            Welcome to Your Business Dashboard
          </h1>
          <p className="mt-2 text-sm text-gray-600">
            Manage your business account on The Trust Nepal from one place.
          </p>
        </div>

        {error && (
          <div className="mb-6 rounded-lg border border-red-200 bg-red-50 p-4 text-sm text-red-700">
            {error}
          </div>
        )}

        {memberships.length === 0 ? (
          <section className="rounded-xl border bg-white p-8 text-center shadow-sm">
            <h2 className="text-xl font-bold text-gray-900">
              No Business Account Found
            </h2>
            <p className="mt-3 text-sm text-gray-600">
              Your account does not currently have an active Business
              Membership. Please contact The Trust Nepal Administration if you
              believe this is a mistake.
            </p>
            <Link
              href="/"
              className="mt-6 inline-block rounded-lg bg-blue-700 px-5 py-3 text-sm font-semibold text-white hover:bg-blue-800"
            >
              Back to Home
            </Link>
          </section>
        ) : (
          <>
            <section className="mb-6 rounded-xl border bg-white p-6 shadow-sm">
              <label
                htmlFor="business-switcher"
                className="mb-2 block text-sm font-semibold text-gray-700"
              >
                Select Business
              </label>

              <select
                id="business-switcher"
                value={selectedId ?? ""}
                onChange={(event) => {
                  setSelectedId(Number(event.target.value));
                  setActiveTab("Customer Reviews");
                }}
                className="w-full rounded-lg border border-gray-300 bg-white px-4 py-3 text-sm text-gray-900 sm:max-w-lg"
              >
                {memberships.map((membership) => {
                  const business = getBusiness(membership.businesses);

                  return (
                    <option key={membership.id} value={membership.id}>
                      {business?.name ?? `Business #${membership.business_id}`}
                    </option>
                  );
                })}
              </select>
            </section>

            {selectedMembership && selectedBusiness && (
              <>
                <section className="rounded-xl bg-blue-800 p-6 text-white shadow-sm">
                  <p className="text-sm text-blue-100">Selected Business</p>
                  <h2 className="mt-2 text-2xl font-bold">
                    {selectedBusiness.name}
                  </h2>

                  <div className="mt-4 flex flex-wrap gap-3">
                    <span className="rounded-full bg-white/15 px-4 py-2 text-sm">
                      {roleLabel(selectedMembership.role)}
                    </span>
                    <span className="rounded-full bg-white/15 px-4 py-2 text-sm">
                      Active Membership
                    </span>
                  </div>
                </section>

                <section className="mt-6 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
                  <div className="rounded-xl border bg-white p-6 shadow-sm">
                    <p className="text-sm text-gray-500">Business</p>
                    <h3 className="mt-3 text-lg font-bold text-gray-900">
                      {selectedBusiness.name}
                    </h3>
                    <p className="mt-2 text-sm text-gray-500">
                      Business ID: {selectedBusiness.id}
                    </p>
                  </div>

                  <div className="rounded-xl border bg-white p-6 shadow-sm">
                    <p className="text-sm text-gray-500">Your Role</p>
                    <h3 className="mt-3 text-lg font-bold text-gray-900">
                      {roleLabel(selectedMembership.role)}
                    </h3>
                    <p className="mt-2 text-sm text-gray-500">
                      Assigned by The Trust Nepal
                    </p>
                  </div>

                  <div className="rounded-xl border bg-white p-6 shadow-sm">
                    <p className="text-sm text-gray-500">Assigned Branches</p>
                    <h3 className="mt-3 text-2xl font-bold text-gray-900">
                      {selectedMembership.role === "owner"
                        ? "All"
                        : assignedBranchCount}
                    </h3>
                    <p className="mt-2 text-sm text-gray-500">
                      {selectedMembership.role === "owner"
                        ? "Business-wide access"
                        : "Branch assignments"}
                    </p>
                  </div>
                </section>

                <div className="mt-8 overflow-x-auto">
                  <div
                    role="tablist"
                    aria-label="Business dashboard sections"
                    className="flex min-w-max border-b border-gray-200"
                  >
                    {(
                      [
                        "Customer Reviews",
                        "Review Replies",
                        "Branch Management",
                        "Business Analytics",
                        ...(selectedMembership.role === "owner" ? ["Team Management" as const] : []),
                      ] as const
                    ).map((tab) => (
                      <button
                        key={tab}
                        type="button"
                        role="tab"
                        aria-selected={activeTab === tab}
                        onClick={() => setActiveTab(tab)}
                        className={`whitespace-nowrap border-b-2 px-4 py-3 text-sm font-semibold transition ${
                          activeTab === tab
                            ? "border-blue-700 text-blue-700"
                            : "border-transparent text-gray-500 hover:border-gray-300 hover:text-gray-800"
                        }`}
                      >
                        {tab}
                      </button>
                    ))}
                  </div>
                </div>

                {activeTab === "Customer Reviews" && (
                <section className="mt-8 rounded-xl border bg-white p-6 shadow-sm">
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div>
                      <h3 className="text-xl font-bold text-gray-900">
                        Customer Reviews
                      </h3>
                      <p className="mt-1 text-sm text-gray-500">
                        Select customer reviews to create a share image branded with The Trust Nepal
                        share image.
                      </p>
                    </div>

                    {canManageReviews && (
                      <span className="rounded-full bg-green-50 px-4 py-2 text-sm font-bold text-green-800">
                        Selected: {selectedReviewIds.length} / 5
                      </span>
                    )}
                  </div>

                  {reviewsLoading ? (
                    <p className="mt-5 text-sm text-gray-500">
                      Loading customer reviews...
                    </p>
                  ) : reviewsError ? (
                    <p className="mt-5 rounded-lg bg-red-50 p-4 text-sm text-red-700">
                      {reviewsError}
                    </p>
                  ) : reviews.length === 0 ? (
                    <p className="mt-5 rounded-lg bg-gray-50 p-4 text-sm text-gray-600">
                      No approved customer reviews are available for this
                      business or your assigned branches.
                    </p>
                  ) : (
                    <>
                      {selectionMessage && (
                        <p
                          role="alert"
                          className="mt-4 rounded-lg border border-amber-200 bg-amber-50 p-3 text-sm font-medium text-amber-800"
                        >
                          {selectionMessage}
                        </p>
                      )}

                      <div className="mt-5 space-y-4">
                        {reviews.map((review) => {
                          const isSelected = selectedReviewIds.includes(
                            review.id
                          );

                          return (
                            <article
                              key={review.id}
                              className={`rounded-xl border p-5 ${
                                isSelected
                                  ? "border-green-500 bg-green-50/50"
                                  : "border-gray-200 bg-white"
                              }`}
                            >
                              <div className="flex flex-wrap items-start justify-between gap-3">
                                <div>
                                  <p className="font-semibold text-gray-900">
                                    {review.customer_name}
                                  </p>
                                  <div className="mt-1">
                                    <Stars rating={review.rating} />
                                  </div>
                                  <p className="mt-2 text-xs text-gray-500">
                                    {review.branch_name} {String.fromCodePoint(0x00B7)}{" "}
                                    {formatDate(review.created_at)}
                                  </p>
                                </div>

                                {canManageReviews && (
                                  <button
                                    type="button"
                                    onClick={() =>
                                      toggleReviewSelection(review.id)
                                    }
                                    className={`rounded-lg px-4 py-2 text-sm font-semibold ${
                                      isSelected
                                        ? "border border-green-300 bg-white text-green-800 hover:bg-green-100"
                                        : "bg-green-700 text-white hover:bg-green-800"
                                    }`}
                                  >
                                    {isSelected ? `${String.fromCodePoint(0x2713)} Selected` : "Select Review"}
                                  </button>
                                )}
                              </div>

                              {review.title && (
                                <h4 className="mt-4 font-semibold text-gray-900">
                                  {review.title}
                                </h4>
                              )}

                              <p className="mt-2 whitespace-pre-wrap text-sm leading-6 text-gray-700">
                                {review.review_text}
                              </p>

                              <form
                                className="mt-5 rounded-xl border border-blue-100 bg-blue-50/50 p-4"
                                onSubmit={(event) => {
                                  event.preventDefault();
                                  void submitBusinessReply(review);
                                }}
                              >
                                <label
                                  htmlFor={`business-reply-${review.id}`}
                                  className="block text-sm font-semibold text-gray-800"
                                >
                                  Reply as {selectedBusiness.name}
                                </label>

                                <textarea
                                  id={`business-reply-${review.id}`}
                                  value={replyDrafts[review.id] ?? ""}
                                  onChange={(event) =>
                                    setReplyDrafts((current) => ({
                                      ...current,
                                      [review.id]: event.target.value,
                                    }))
                                  }
                                  rows={3}
                                  maxLength={2000}
                                  placeholder="Write a professional response to this review..."
                                  className="mt-2 w-full rounded-lg border border-gray-300 bg-white px-3 py-2 text-sm text-gray-900 outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-100"
                                />

                                <div className="mt-3 flex flex-wrap items-center justify-between gap-3">
                                  <span className="text-xs text-gray-500">
                                    Keep your reply helpful and respectful.
                                  </span>

                                  <button
                                    type="submit"
                                    disabled={
                                      replySavingId === review.id ||
                                      !(replyDrafts[review.id] ?? "").trim()
                                    }
                                    className="rounded-lg bg-blue-700 px-4 py-2 text-sm font-semibold text-white hover:bg-blue-800 disabled:cursor-not-allowed disabled:opacity-50"
                                  >
                                    {replySavingId === review.id
                                      ? "Submitting..."
                                      : "Submit Reply"}
                                  </button>
                                </div>

                                {replyErrors[review.id] && (
                                  <p role="alert" className="mt-3 text-sm text-red-700">
                                    {replyErrors[review.id]}
                                  </p>
                                )}

                                {replySuccess[review.id] && (
                                  <p role="status" className="mt-3 text-sm text-green-700">
                                    {replySuccess[review.id]}
                                  </p>
                                )}
                              </form>
                            </article>
                          );
                        })}
                      </div>

                      {canManageReviews && (
                      <div className="mt-6 rounded-xl border border-green-100 bg-green-50 p-5">
                        <h4 className="font-bold text-gray-900">
                          Share Selected Reviews
                        </h4>
                        <p className="mt-1 text-sm text-gray-600">
                          The share image includes only the reviews you have
                          selected, with The Trust Nepal branding.
                        </p>

                        <div className="mt-4 flex flex-wrap gap-3">
                          <button
                            type="button"
                            disabled={
                              selectedReviews.length === 0 || shareLoading
                            }
                            onClick={downloadShareImage}
                            className="rounded-lg bg-green-700 px-4 py-2.5 text-sm font-semibold text-white hover:bg-green-800 disabled:cursor-not-allowed disabled:opacity-40"
                          >
                            {shareLoading ? "Preparing..." : "Download Image"}
                          </button>

                          <button
                            type="button"
                            disabled={
                              selectedReviews.length === 0 || shareLoading
                            }
                            onClick={shareReviews}
                            className="rounded-lg border border-green-700 px-4 py-2.5 text-sm font-semibold text-green-800 hover:bg-green-100 disabled:cursor-not-allowed disabled:opacity-40"
                          >
                            Share Image
                          </button>

                          <button
                            type="button"
                            onClick={openFacebookShare}
                            className="rounded-lg border border-blue-300 bg-white px-4 py-2.5 text-sm font-semibold text-blue-700 hover:bg-blue-50"
                          >
                            Share Profile on Facebook
                          </button>

                          <button
                            type="button"
                            onClick={copyBusinessLink}
                            className="rounded-lg border border-gray-300 bg-white px-4 py-2.5 text-sm font-semibold text-gray-700 hover:bg-gray-50"
                          >
                            Copy Business Link
                          </button>
                        </div>

                        {shareMessage && (
                          <p role="status" className="mt-3 text-sm text-green-800">
                            {shareMessage}
                          </p>
                        )}

                        <p className="mt-3 text-xs leading-5 text-gray-500">
                          Instagram and TikTok: download the image, then upload
                          it manually in the respective app. Direct automatic
                          publishing requires separate platform authorization.
                        </p>
                      </div>
                      )}
                    </>
                  )}
                </section>
                )}

                {activeTab === "Review Replies" && (
                <section className="mt-8 rounded-xl border bg-white p-6 shadow-sm">
                  <div>
                    <h3 className="text-xl font-bold text-gray-900">
                      Review Replies
                    </h3>
                    <p className="mt-1 text-sm text-gray-500">
                      Replies submitted by authorized members of this business
                      are shown here.
                    </p>
                  </div>

                  {reviewsLoading ? (
                    <p className="mt-5 text-sm text-gray-500">
                      Loading business replies...
                    </p>
                  ) : reviewsError ? (
                    <p className="mt-5 rounded-lg bg-red-50 p-4 text-sm text-red-700">
                      {reviewsError}
                    </p>
                  ) : ownReplies.length === 0 ? (
                    <p className="mt-5 rounded-lg bg-gray-50 p-4 text-sm text-gray-600">
                      No replies have been submitted for approved reviews of
                      this business yet.
                    </p>
                  ) : (
                    <div className="mt-5 space-y-4">
                      {ownReplies.map((reply) => (
                        <article
                          key={reply.id}
                          className="rounded-xl border border-gray-200 p-5"
                        >
                          <div className="flex flex-wrap items-center justify-between gap-2">
                            <p className="font-semibold text-gray-900">
                              Review by: {reply.customer_name}
                            </p>
                            <span className="text-xs text-gray-500">
                              {reply.branch_name}
                            </span>
                          </div>

                          <div className="mt-2">
                            <Stars rating={reply.rating} />
                          </div>

                          {reply.review_title && (
                            <h4 className="mt-3 font-semibold text-gray-800">
                              {reply.review_title}
                            </h4>
                          )}

                          <p className="mt-2 whitespace-pre-wrap text-sm leading-6 text-gray-700">
                            {reply.review_text}
                          </p>

                          <div className="mt-4 rounded-lg border border-green-100 bg-green-50 p-4">
                            <div className="flex flex-wrap items-center justify-between gap-2">
                              <p className="text-sm font-bold text-green-900">
                                {reply.responder_name}
                              </p>
                              <span className="text-xs text-gray-500">
                                {formatDate(reply.created_at)}
                              </span>
                            </div>
                            <p className="mt-2 whitespace-pre-wrap text-sm leading-6 text-gray-800">
                              {reply.reply_text}
                            </p>
                          </div>
                        </article>
                      ))}
                    </div>
                  )}
                </section>
                )}

                {activeTab === "Branch Management" && (
                  <BusinessBranchManager businessId={selectedBusiness.id} role={selectedMembership.role} />
                )}

                {activeTab === "Business Analytics" && (
                  <BusinessAnalytics businessId={selectedBusiness.id} />
                )}

                {activeTab === "Team Management" && selectedMembership.role === "owner" && (
                  <BusinessTeamManager businessId={selectedBusiness.id} />
                )}
              </>
            )}
          </>
        )}
      </div>
    </main>
  );
}
