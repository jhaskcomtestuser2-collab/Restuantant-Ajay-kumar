import { NextResponse } from "next/server";
import { requireStaff } from "@/lib/auth";
import { createCustomerReview, getCustomerReviews, getReviewStats } from "@/lib/mongo-store";
import { checkRateLimit, getClientIp } from "@/lib/rate-limit";

function maskPhone(phone?: string): string | undefined {
  if (!phone) return undefined;
  const cleaned = phone.trim();
  if (cleaned.length <= 6) return "****";
  return cleaned.slice(0, 4) + "****" + cleaned.slice(-2);
}

export async function GET(request: Request) {
  try {
    let isStaff = false;
    try {
      await requireStaff(request);
      isStaff = true;
    } catch {
      isStaff = false;
    }

    const { searchParams } = new URL(request.url);
    const limit = Math.max(1, Math.min(200, Number(searchParams.get("limit")) || 100));
    const [rawReviews, stats] = await Promise.all([
      getCustomerReviews(limit),
      getReviewStats(),
    ]);

    // BUG-005: Mask customer phone numbers for public visitors
    const reviews = isStaff
      ? rawReviews
      : rawReviews.map((r) => ({
          ...r,
          customer_phone: maskPhone(r.customer_phone),
        }));

    return NextResponse.json({ reviews, stats });
  } catch (error) {
    return NextResponse.json(
      { error: error instanceof Error ? error.message : "Failed to load reviews" },
      { status: 500 }
    );
  }
}

export async function POST(request: Request) {
  try {
    // BUG-004: Rate limiting review submissions (max 5 reviews / minute per IP)
    const clientIp = getClientIp(request);
    const rateCheck = checkRateLimit(`review_${clientIp}`, { limit: 5, windowMs: 60_000 });
    if (!rateCheck.success) {
      return NextResponse.json(
        { error: `Too many review submissions. Please wait ${rateCheck.retryAfterSeconds} seconds before trying again.` },
        { status: 429 }
      );
    }

    const body = await request.json();
    const { table_token, rating, tags, comment, customer_name, customer_phone } = body;
    if (!table_token || !rating) {
      return NextResponse.json({ error: "Table identifier and star rating are required." }, { status: 400 });
    }

    const review = await createCustomerReview({
      table_token_or_id: table_token,
      rating: Number(rating),
      tags,
      comment,
      customer_name,
      customer_phone,
    });
    const stats = await getReviewStats();
    return NextResponse.json({ review, stats }, { status: 201 });
  } catch (error) {
    return NextResponse.json(
      { error: error instanceof Error ? error.message : "Failed to record customer review" },
      { status: 400 }
    );
  }
}
