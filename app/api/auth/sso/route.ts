// indialeaguetables.com/app/api/auth/sso/route.ts
import { NextRequest, NextResponse } from "next/server";
import { clerkClient } from "@clerk/nextjs/server";
import { adminAuth } from "@/lib/firebase-admin";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const ALLOWED_ORIGINS = [
  "https://debtcircle.in",
  "https://www.debtcircle.in",
];

function corsHeaders(origin: string | null) {
  const allowed =
    origin && ALLOWED_ORIGINS.includes(origin)
      ? origin
      : ALLOWED_ORIGINS[0];

  return {
    "Access-Control-Allow-Origin": allowed,
    "Access-Control-Allow-Methods": "POST, OPTIONS",
    "Access-Control-Allow-Headers": "Content-Type",
    "Access-Control-Max-Age": "86400",
    "Vary": "Origin",
  };
}

export async function OPTIONS(req: NextRequest) {
  return new NextResponse(null, {
    status: 204,
    headers: corsHeaders(req.headers.get("origin")),
  });
}

export async function POST(req: NextRequest) {
  const headers = corsHeaders(req.headers.get("origin"));

  // ---- Step 1: parse body ----
  let token: string | undefined;
  try {
    const body = await req.json();
    token = body?.token;
  } catch {
    return NextResponse.json(
      { error: "Invalid JSON body" },
      { status: 400, headers }
    );
  }

  if (!token) {
    return NextResponse.json(
      { error: "Token is required" },
      { status: 400, headers }
    );
  }

  // ---- Step 2: verify Firebase token ----
  let email: string | undefined;
  try {
    const decoded = await adminAuth.verifyIdToken(token);
    email = decoded.email;
  } catch (err) {
    console.error("[SSO] Firebase verifyIdToken failed:", err);
    return NextResponse.json(
      { error: "Invalid or expired Firebase token" },
      { status: 401, headers }
    );
  }

  if (!email) {
    return NextResponse.json(
      { error: "Firebase token has no email" },
      { status: 400, headers }
    );
  }

  // ---- Step 3: find or create Clerk user ----
  const client = await clerkClient();
  let clerkUser;

  try {
    const list = await client.users.getUserList({ emailAddress: [email] });
    if (list.data.length > 0) {
      clerkUser = list.data[0];
    }
  } catch (err) {
    // Not fatal — fall through to createUser
    console.error("[SSO] getUserList failed:", err);
  }

  if (!clerkUser) {
    try {
      clerkUser = await client.users.createUser({
        emailAddress: [email],
        skipPasswordRequirement: true, // 🔑 required if Clerk has a password policy
      });
    } catch (err: any) {
      console.error("[SSO] createUser failed:", err);

      // Race condition: user was created between getUserList and createUser
      if (err?.errors?.[0]?.code === "form_identifier_exists") {
        try {
          const retry = await client.users.getUserList({
            emailAddress: [email],
          });
          if (retry.data.length > 0) {
            clerkUser = retry.data[0];
          }
        } catch (retryErr) {
          console.error("[SSO] retry getUserList failed:", retryErr);
        }
      }

      if (!clerkUser) {
        return NextResponse.json(
          {
            error: "Could not create Clerk user",
            details: err?.errors?.[0]?.message || err?.message || "Unknown",
          },
          { status: 500, headers }
        );
      }
    }
  }

  // ---- Step 4: create sign-in token ----
  try {
    const signInToken = await client.signInTokens.createSignInToken({
      userId: clerkUser.id,
      expiresInSeconds: 60 * 5,
    });

    return NextResponse.json({ token: signInToken.token }, { headers });
  } catch (err) {
    console.error("[SSO] createSignInToken failed:", err);
    return NextResponse.json(
      { error: "Failed to create sign-in token" },
      { status: 500, headers }
    );
  }
}