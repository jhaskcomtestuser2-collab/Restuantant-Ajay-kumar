import { NextResponse } from "next/server";
import { getMongoDb } from "@/lib/mongodb";

export async function GET() {
  const startTime = Date.now();
  try {
    const db = await getMongoDb();
    // Ping MongoDB to verify connection health
    await db.command({ ping: 1 });
    const latency = Date.now() - startTime;

    return NextResponse.json({
      status: "healthy",
      timestamp: new Date().toISOString(),
      database: {
        status: "connected",
        latency_ms: latency,
      },
      uptime_seconds: Math.floor(process.uptime()),
    });
  } catch (error) {
    return NextResponse.json(
      {
        status: "unhealthy",
        timestamp: new Date().toISOString(),
        database: {
          status: "disconnected",
          error: error instanceof Error ? error.message : "Database ping failed",
        },
      },
      { status: 503 }
    );
  }
}
