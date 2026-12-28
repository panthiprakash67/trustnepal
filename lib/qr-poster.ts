export async function createQrPosterBlob(
  qrDataUrl: string,
  companyName: string,
  companySlug: string,
  categoryName: string
): Promise<Blob> {
  if (!qrDataUrl) throw new Error("Generate the QR code first.");
  const canvas = document.createElement("canvas");
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("Unable to create QR poster.");
  const width = 1200;
  const height = 1800;
  canvas.width = width;
  canvas.height = height;
  const green = "#087A45";
  const dark = "#17251D";
  const muted = "#52635A";
  ctx.fillStyle = "#F5F9F6";
  ctx.fillRect(0, 0, width, height);
  ctx.fillStyle = "#FFFFFF";
  ctx.beginPath();
  ctx.roundRect(42, 42, 1116, 273, 32);
  ctx.fill();
  ctx.fillStyle = green;
  ctx.fillRect(42, 42, 1116, 23);
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillStyle = green;
  ctx.font = "bold 82px Arial";
  ctx.fillText("The Trust Nepal", 600, 125);
  ctx.fillStyle = muted;
  ctx.font = "31px Arial";
  ctx.fillText("Nepal's Trusted Review Platform.", 600, 205);
  ctx.fillStyle = dark;
  ctx.font = "bold 23px Arial";
  ctx.fillText("REAL EXPERIENCES. TRUSTED DECISIONS.", 600, 270);
  ctx.fillStyle = green;
  ctx.font = "bold 34px Arial";
  ctx.fillText("SCAN TO REVIEW", 600, 365);
  ctx.fillStyle = dark;
  ctx.font = "bold 40px Arial";
  const words = (companyName || "Company").split(/\s+/);
  const lines: string[] = [];
  let currentLine = "";
  for (const word of words) {
    const testLine = currentLine ? currentLine + " " + word : word;
    if (ctx.measureText(testLine).width <= 1080) currentLine = testLine;
    else {
      if (currentLine) lines.push(currentLine);
      currentLine = word;
    }
  }
  if (currentLine) lines.push(currentLine);
  let companyY = 435;
  for (const line of lines) {
    ctx.fillText(line, 600, companyY);
    companyY += 54;
  }
  const qrImage = new Image();
  await new Promise<void>((resolve, reject) => {
    qrImage.onload = () => resolve();
    qrImage.onerror = () => reject(new Error("Unable to load QR image."));
    qrImage.src = qrDataUrl;
  });
  const qrSize = 820;
  const panelTop = companyY + 20;
  const panelBottom = panelTop + qrSize + 52;
  ctx.fillStyle = "#FFFFFF";
  ctx.strokeStyle = "#DCE8E0";
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.roundRect(145, panelTop, 910, qrSize + 52, 30);
  ctx.fill();
  ctx.stroke();
  ctx.imageSmoothingEnabled = false;
  ctx.drawImage(qrImage, 190, panelTop + 26, qrSize, qrSize);
  ctx.imageSmoothingEnabled = true;
  const footerY = panelBottom + 38;
  ctx.fillStyle = dark;
  ctx.font = "bold 28px Arial";
  const categoryKey = (categoryName || "").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
  const targetByCategory: Record<string, string> = {
    books: "book", movies: "movie", products: "product", restaurants: "restaurant",
    hotels: "hotel", finance: "financial service provider", education: "educational institution",
    health: "healthcare provider", "internet-broadband": "internet service provider",
    services: "service provider",
  };
  const target = targetByCategory[categoryKey] ?? "business";
  ctx.fillText("Scan to visit and review this " + target, 600, footerY);
  ctx.fillStyle = muted;
  ctx.font = "23px Arial";
  ctx.fillText("Your experience matters. Share your review.", 600, footerY + 55);
  ctx.fillStyle = green;
  ctx.beginPath();
  ctx.roundRect(42, height - 125, 1116, 83, 22);
  ctx.fill();
  ctx.fillStyle = "#FFFFFF";
  ctx.font = "bold 24px Arial";
  ctx.fillText("THE TRUST NEPAL  " + String.fromCodePoint(0x2022) + "  SHARE YOUR EXPERIENCE", 600, height - 83);
  return new Promise((resolve, reject) => {
    canvas.toBlob((blob) => blob ? resolve(blob) : reject(new Error("Could not generate QR poster.")), "image/png");
  });
}

