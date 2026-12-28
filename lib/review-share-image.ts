export type CustomerReview = {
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


export async function createReviewShareImage(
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
