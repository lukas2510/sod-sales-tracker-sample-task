import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { getSalesData, incrementSales, setSalesCount } from "@/lib/sales";
import { logger } from "@/lib/logger";

// Schema for POST request body validation
const postBodySchema = z
  .object({
    increment: z.number().int().positive().optional(),
    setCount: z.number().int().nonnegative().optional(),
  })
  .refine((data) => data.increment !== undefined || data.setCount !== undefined, {
    message: "Either 'increment' or 'setCount' is required",
  });

/**
 * GET /api/sales
 * Public endpoint to get current sales data with pagination
 * Query params: page (default 1), limit (default 50, max 100)
 */
export async function GET(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url);
    const limit = Math.max(Math.min(parseInt(searchParams.get("limit") || "50") || 50, 100), 1);
    const page = Math.max(parseInt(searchParams.get("page") || "1") || 1, 1);
    const skip = (page - 1) * limit;

    const data = await getSalesData(limit, skip);
    return NextResponse.json({ ...data, page, limit });
  } catch (error) {
    logger.error("Error fetching sales data:", error);
    return NextResponse.json(
      { error: "Failed to fetch sales data" },
      { status: 500 }
    );
  }
}

/**
 * POST /api/sales
 * Protected endpoint to increment or set sales count
 * Requires x-api-key header for authentication
 */
export async function POST(request: NextRequest) {
  // Validate API key
  const apiKey = request.headers.get("x-api-key");
  const expectedApiKey = process.env.SALES_API_KEY;

  if (!expectedApiKey) {
    logger.error("SALES_API_KEY environment variable not set");
    return NextResponse.json(
      { error: "Server configuration error" },
      { status: 500 }
    );
  }

  if (!apiKey || apiKey !== expectedApiKey) {
    return NextResponse.json(
      { error: "Unauthorized - Invalid API key" },
      { status: 401 }
    );
  }

  try {
    const body = await request.json().catch(() => ({}));

    // Validate request body with Zod
    const parsed = postBodySchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || "Invalid request body" },
        { status: 400 }
      );
    }

    const { increment, setCount } = parsed.data;

    // If setCount is provided, set the count to that value (Bonus feature)
    if (typeof setCount === "number") {
      const data = await setSalesCount(setCount);

      return NextResponse.json({
        count: data.count,
        timestamps: data.timestamps,
        hasMore: data.hasMore,
        action: "set",
      });
    }

    // Otherwise, increment the count (Zod already validates increment is positive integer)
    const result = await incrementSales(increment ?? 1);

    return NextResponse.json({
      count: result.count,
      timestamp: result.timestamp,
      newTimestamps: result.newTimestamps,
      action: "increment",
      incrementedBy: increment ?? 1,
    });
  } catch (error) {
    logger.error("Error updating sales:", error);
    return NextResponse.json(
      { error: "Failed to update sales" },
      { status: 500 }
    );
  }
}
