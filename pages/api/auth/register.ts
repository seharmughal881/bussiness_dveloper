import type { NextApiRequest, NextApiResponse } from "next";
import { z } from "zod";
import bcrypt from "bcryptjs";
import { prisma } from "@/lib/prisma";
import { logActivity } from "@/lib/activity";

// New self-serve signups land in the lowest-privilege role. Promoting to bd /
// admin / super_admin happens out of band (Prisma Studio / a follow-up admin
// UI) — we never let the client pick a role on its own.
const DEFAULT_ROLE = "developer" as const;

const RegisterSchema = z.object({
  name: z.string().trim().min(1, "Name is required").max(160),
  email: z.string().trim().toLowerCase().email("Email must be valid").max(200),
  password: z.string().min(8, "Password must be at least 8 characters").max(200),
});

function isPrismaKnownError(err: unknown): err is { code: string; meta?: unknown } {
  return (
    typeof err === "object" &&
    err !== null &&
    "code" in err &&
    typeof (err as { code: unknown }).code === "string"
  );
}

export default async function handler(req: NextApiRequest, res: NextApiResponse) {
  if (req.method !== "POST") {
    res.setHeader("Allow", "POST");
    return res.status(405).json({ error: "Method not allowed" });
  }

  const parsed = RegisterSchema.safeParse(req.body);
  if (!parsed.success) {
    return res.status(400).json({ error: "Validation failed", issues: parsed.error.issues });
  }
  const { name, email, password } = parsed.data;

  // bcrypt with cost factor 10 — plenty for dev, low enough for the synchronous
  // signup path. Bump to 12 in prod.
  const passwordHash = await bcrypt.hash(password, 10);

  try {
    const user = await prisma.user.create({
      data: {
        name,
        email,
        passwordHash,
        role: DEFAULT_ROLE,
        emailVerified: new Date(), // self-serve dev — skip the email-verification flow for now
      },
      select: { id: true, name: true, email: true, role: true },
    });

    await logActivity({
      type: "follow_up",
      description: `New user signup: ${user.name ?? user.email}`,
      userName: user.name ?? user.email,
      userId: user.id,
    });

    return res.status(201).json({ data: user });
  } catch (err) {
    if (isPrismaKnownError(err) && err.code === "P2002") {
      return res
        .status(409)
        .json({ error: "An account with that email already exists" });
    }
    // eslint-disable-next-line no-console
    console.error("[api/auth/register] error:", err);
    const message = err instanceof Error ? err.message : "Internal server error";
    return res.status(500).json({ error: message });
  }
}
