import { NextResponse } from "next/server";
import { authErrorStatus, requireStaff } from "@/lib/auth";
import { bulkUpdateMenuItemsAvailability, createMenuItem, getMenuItems } from "@/lib/mongo-store";

export async function GET(request: Request) {
  try {
    const params = new URL(request.url).searchParams;
    return NextResponse.json({
      items: await getMenuItems(params.get("available") === "true", params.get("category_id") || undefined),
    });
  } catch (error) {
    return NextResponse.json(
      { error: error instanceof Error ? error.message : "Failed to fetch items" },
      { status: 500 }
    );
  }
}

export async function POST(request: Request) {
  try {
    await requireStaff(request, ["manager"]);
    const body = await request.json();
    if (!body.name || !body.category_id || body.price === undefined) {
      return NextResponse.json({ error: "Name, category, and price are required." }, { status: 400 });
    }
    const item = await createMenuItem({
      name: String(body.name).trim(),
      category_id: String(body.category_id),
      description: String(body.description || "").trim(),
      price: Number(body.price),
      image_url: String(body.image_url || ""),
      is_vegetarian: body.is_vegetarian ?? true,
      is_available: body.is_available ?? true,
      display_order: Number(body.display_order) || 0,
      prep_time_minutes: Number(body.prep_time_minutes) || 15,
      variants: Array.isArray(body.variants) ? body.variants : [],
      addons: Array.isArray(body.addons) ? body.addons : [],
    });
    return NextResponse.json({ item }, { status: 201 });
  } catch (error) {
    return NextResponse.json(
      { error: error instanceof Error ? error.message : "Failed to create menu item" },
      { status: authErrorStatus(error, 500) }
    );
  }
}

export async function PATCH(request: Request) {
  try {
    await requireStaff(request, ["manager", "kitchen"]);
    const body = await request.json();
    if (typeof body.is_available === "boolean") {
      await bulkUpdateMenuItemsAvailability(body.is_available, body.category_id);
      return NextResponse.json({ success: true, is_available: body.is_available });
    }
    return NextResponse.json({ error: "Missing is_available boolean parameter" }, { status: 400 });
  } catch (error) {
    return NextResponse.json(
      { error: error instanceof Error ? error.message : "Failed to update items" },
      { status: authErrorStatus(error, 400) }
    );
  }
}
