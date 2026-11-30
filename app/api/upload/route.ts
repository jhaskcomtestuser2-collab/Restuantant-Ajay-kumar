import { NextResponse } from "next/server";
import { uploadToSupabaseStorage } from "@/lib/supabase-storage";
import { authErrorStatus, requireStaff } from "@/lib/auth";

export const runtime = "nodejs";

export async function POST(request: Request) {
  try {
    await requireStaff(request, ["manager"]);
    const formData = await request.formData();
    const file = formData.get("file");
    const bucket = String(formData.get("bucket") || "menu");
    if (!(file instanceof File)) return NextResponse.json({ error: "No file provided" }, { status: 400 });
    if (file.size > 10 * 1024 * 1024) return NextResponse.json({ error: "File must be 10MB or smaller" }, { status: 413 });
    const isInvoice = ["invoice", "invoices"].includes(bucket);
    const allowed = isInvoice ? ["application/pdf", "text/html"] : ["image/jpeg", "image/png", "image/webp"];
    if (!allowed.includes(file.type)) return NextResponse.json({ error: `Unsupported file type. Allowed: ${allowed.join(", ")}` }, { status: 415 });
    const result = await uploadToSupabaseStorage(file, isInvoice ? "raw" : "image", isInvoice ? "invoices" : "menu");
    return NextResponse.json({ success: true, url: result.url, public_id: result.key, bucket: isInvoice ? "invoices" : "menu" });
  } catch (error) {
    return NextResponse.json({ error: error instanceof Error ? error.message : "Failed to upload file" }, { status: authErrorStatus(error, 500) });
  }
}
