// indialeaguetables.com/app/api/auth/sso/route.ts
import { NextRequest, NextResponse } from "next/server";
import { clerkClient } from "@clerk/nextjs/server";
import { adminAuth } from "@/lib/firebase-admin";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

// Only these origins are allowed to call this endpoint
const ALLOWED_ORIGINS = [
  "https://debtcircle.in",
  "https://www.debtcircle.in",
  // add your localhost for dev if you want to test locally:
  // "http://localhost:3000",
];

function corsHeaders(origin: string | null) {
  // Reflect the origin only if it's in the allow-list.
  // If not allowed, still return a valid header for the first allowed origin
  // (browser will reject the response itself if origin doesn't match).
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

// 1) Handle the preflight request
export async function OPTIONS(req: NextRequest) {
  return new NextResponse(null, {
    status: 204,
    headers: corsHeaders(req.headers.get("origin")),
  });
}

// 2) Handle the actual POST
export async function POST(req: NextRequest) {
  const headers = corsHeaders(req.headers.get("origin"));

  try {
    const { token } = await req.json();

    if (!token) {
      return NextResponse.json(
        { error: "Token is required" },
        { status: 400, headers }
      );
    }

    // const adminAuth = getAdminAuth();
    const decodedToken = await adminAuth.verifyIdToken(token);
    const { email } = decodedToken;

    if (!email) {
      return NextResponse.json(
        { error: "Firebase token does not contain an email address" },
        { status: 400, headers }
      );
    }

    const client = await clerkClient();
    const userList = await client.users.getUserList({
      emailAddress: [email],
    });

    let clerkUser;
    if (userList.data.length > 0) {
      clerkUser = userList.data[0];
    } else {
      clerkUser = await client.users.createUser({
        emailAddress: [email],
      });
    }

    const signInToken = await client.signInTokens.createSignInToken({
      userId: clerkUser.id,
      expiresInSeconds: 60 * 5,
    });

    return NextResponse.json({ token: signInToken.token }, { headers });
  } catch (error) {
    console.error("SSO API error:", error);
    return NextResponse.json(
      { error: "Authentication failed. Invalid or expired Firebase token." },
      { status: 401, headers }
    );
  }
}