import { createHmac, randomBytes, randomUUID, scrypt as nodeScrypt, timingSafeEqual } from "node:crypto";
import { promisify } from "node:util";
import { getMongoDb } from "@/lib/mongodb";

const scrypt = promisify(nodeScrypt);
const SESSION_COOKIE = "restaurant_session";
const SESSION_TTL_SECONDS = 60 * 60 * 24 * 7;
function getAuthSecret(): string {
  const secret = process.env.AUTH_SECRET;
  if (!secret || secret.length < 32) {
    if (process.env.NODE_ENV === "production") {
      throw new Error("AUTH_SECRET must be configured with at least 32 characters.");
    }
    return secret && secret.length > 0 ? secret : "dev-only-secret-key-must-be-replaced-in-production-min32chars";
  }
  return secret;
}

export type StaffRole = "manager" | "kitchen";
export type StaffProfile = { role: StaffRole; full_name: string; restaurant_id: string };

export class AuthError extends Error {
  constructor(message: string, public readonly status: 400 | 401 | 403 | 409 = 401) {
    super(message);
    this.name = "AuthError";
  }
}

function encode(value: string) {
  return Buffer.from(value).toString("base64url");
}

function sign(payload: string) {
  const secret = getAuthSecret();
  return createHmac("sha256", secret).update(payload).digest("base64url");
}

function createSessionToken(userId: string) {
  const expiresAt = Math.floor(Date.now() / 1000) + SESSION_TTL_SECONDS;
  const payload = encode(JSON.stringify({ sub: userId, exp: expiresAt }));
  return `${payload}.${sign(payload)}`;
}

function verifySessionToken(token: string) {
  const [payload, signature] = token.split(".");
  if (!payload || !signature) return null;
  const expected = Buffer.from(sign(payload));
  const received = Buffer.from(signature);
  if (expected.length !== received.length || !timingSafeEqual(expected, received)) return null;
  try {
    const parsed = JSON.parse(Buffer.from(payload, "base64url").toString("utf8")) as { sub?: string; exp?: number };
    return parsed.sub && parsed.exp && parsed.exp > Math.floor(Date.now() / 1000) ? parsed.sub : null;
  } catch {
    return null;
  }
}

function getCookie(request: Request) {
  return request.headers.get("cookie")?.match(/(?:^|;\s*)restaurant_session=([^;]+)/)?.[1];
}

async function hashPassword(password: string, salt = randomBytes(16).toString("hex")) {
  const derived = (await scrypt(password, salt, 64)) as Buffer;
  return `${salt}:${derived.toString("hex")}`;
}

async function checkPassword(password: string, stored: string) {
  const [salt, expectedHex] = stored.split(":");
  if (!salt || !expectedHex) return false;
  const actual = await hashPassword(password, salt);
  return timingSafeEqual(Buffer.from(actual.split(":")[1], "hex"), Buffer.from(expectedHex, "hex"));
}

export async function createStaffAccount(email: string, password: string, fullName: string) {
  const db = await getMongoDb();
  const settings = await db.collection("settings").findOne({}, { projection: { id: 1 } });
  const user = {
    id: randomUUID(),
    email: email.trim().toLowerCase(),
    password_hash: await hashPassword(password),
    full_name: fullName.trim(),
    role: "manager" as StaffRole,
    restaurant_id: String(settings?.id ?? "default-restaurant"),
    created_at: new Date().toISOString(),
  };
  try {
    await db.collection("users").insertOne(user);
  } catch (error) {
    if ((error as { code?: number }).code === 11000) throw new AuthError("An account with this email already exists.", 409);
    throw error;
  }
  return { user: { id: user.id, email: user.email }, access_token: createSessionToken(user.id) };
}

export async function loginStaff(email: string, password: string) {
  const db = await getMongoDb();
  const user = await db.collection("users").findOne<{ id: string; email: string; password_hash: string; role: StaffRole; full_name: string; restaurant_id: string }>({ email: email.trim().toLowerCase() });
  if (!user || !(await checkPassword(password, user.password_hash))) throw new AuthError("Invalid email or password.", 401);
  return { user: { id: user.id, email: user.email }, access_token: createSessionToken(user.id) };
}

export async function requireStaffToken(
  token: string | undefined,
  allowedRoles: readonly StaffRole[] = ["manager", "kitchen"],
) {
  if (!token) throw new AuthError("Authentication required", 401);
  const userId = verifySessionToken(token);
  if (!userId) throw new AuthError("Invalid or expired session", 401);
  const db = await getMongoDb();
  const user = await db.collection("users").findOne<{ id: string; email: string; role: StaffRole; full_name: string; restaurant_id: string }>({ id: userId });
  if (!user) throw new AuthError("Staff account not found", 401);
  if (!allowedRoles.includes(user.role)) throw new AuthError("You do not have permission to access this workspace.", 403);
  return { token, user: { id: user.id, email: user.email }, profile: { role: user.role, full_name: user.full_name, restaurant_id: user.restaurant_id } };
}

export async function getStaffFromCookies(
  cookieStore: { get(name: string): { value: string } | undefined },
  allowedRoles: readonly StaffRole[] = ["manager"],
) {
  try {
    const token = cookieStore.get(SESSION_COOKIE)?.value;
    return await requireStaffToken(token, allowedRoles);
  } catch {
    return null;
  }
}

export async function requireStaff(request: Request, allowedRoles: readonly StaffRole[] = ["manager", "kitchen"]) {
  const token = request.headers.get("authorization")?.replace(/^Bearer\s+/i, "") || getCookie(request);
  return requireStaffToken(token, allowedRoles);
}

export function authErrorStatus(error: unknown, fallback: number) {
  return error instanceof AuthError ? error.status : fallback;
}

export function sessionCookie(token: string) {
  return `${SESSION_COOKIE}=${token}; Path=/; HttpOnly; SameSite=Lax; Max-Age=${SESSION_TTL_SECONDS}${process.env.NODE_ENV === "production" ? "; Secure" : ""}`;
}

export async function hasAnyStaffAccount(): Promise<boolean> {
  const db = await getMongoDb();
  const count = await db.collection("users").countDocuments();
  return count > 0;
}

export async function resetStaffPasswordWithMasterPin(email: string, pin: string, newPassword: string) {
  const masterPin = (process.env.MASTER_OWNER_PIN || "2402").trim();
  const cleanEmail = email.trim().toLowerCase();

  if (!cleanEmail || !cleanEmail.includes("@")) {
    throw new AuthError("Enter a valid email address.", 400);
  }
  if (!pin || pin.trim() !== masterPin) {
    throw new AuthError("Invalid Master Owner PIN / Security Key.", 403);
  }
  if (!newPassword || newPassword.length < 8) {
    throw new AuthError("New password must be at least 8 characters.", 400);
  }

  const db = await getMongoDb();
  const existingUser = await db.collection("users").findOne<{ id: string; email: string }>({ email: cleanEmail });
  const newHash = await hashPassword(newPassword);
  const now = new Date().toISOString();

  if (existingUser) {
    await db.collection("users").updateOne(
      { email: cleanEmail },
      { $set: { password_hash: newHash, updated_at: now } }
    );
    return {
      action: "updated",
      message: `Password updated successfully for ${cleanEmail}. You can now sign in.`,
    };
  } else {
    // Bootstrap / authorize new staff account with Master Owner PIN
    const settings = await db.collection("settings").findOne({}, { projection: { id: 1 } });
    const newUser = {
      id: randomUUID(),
      email: cleanEmail,
      password_hash: newHash,
      full_name: cleanEmail.split("@")[0] || "Restaurant Manager",
      role: "manager" as StaffRole,
      restaurant_id: String(settings?.id ?? "restaurant-default"),
      created_at: now,
      updated_at: now,
    };
    await db.collection("users").insertOne(newUser);
    return {
      action: "created",
      message: `Staff account authorized and created for ${cleanEmail}. You can now sign in.`,
    };
  }
}

export { SESSION_COOKIE };
