// indialeaguetables.com/app/api/auth/sso/route.ts
import { NextRequest, NextResponse } from "next/server";
import { clerkClient } from "@clerk/nextjs/server";
import { adminAuth } from "@/lib/firebase-admin"; // Adjust path if needed

export async function POST(req: NextRequest) {
  try {
    const { token } = await req.json();

    if (!token) {
      return NextResponse.json({ error: "Token is required" }, { status: 400 });
    }

    // 1. Verify the Firebase ID token
    const decodedToken = await adminAuth.verifyIdToken(token);
    const { email } = decodedToken;

    if (!email) {
      return NextResponse.json(
        { error: "Firebase token does not contain an email address" },
        { status: 400 }
      );
    }

    // 2. Find or create the user in Clerk
    const client = await clerkClient();
    const userList = await client.users.getUserList({ emailAddress: [email] });
    
    let clerkUser;
    if (userList.data.length > 0) {
      clerkUser = userList.data[0];
      console.log('clerkUser already: ',clerkUser);
      
    } else {
      // Create a new user in Clerk if they don't exist
      clerkUser = await client.users.createUser({
        emailAddress: [email],
        // Optionally sync other fields from Firebase if available
        // firstName: decodedToken.name?.split(" ")[0],
        // lastName: decodedToken.name?.split(" ").slice(1).join(" "),
        // externalId: decodedToken.uid, // Store Firebase UID for future reference
      });
      console.log('clerkUser created: ',clerkUser);
    }

    // 3. Generate a one-time Clerk Sign-In Token (short-lived for security)
    const signInToken = await client.signInTokens.createSignInToken({
      userId: clerkUser.id,
      expiresInSeconds: 60 * 5, // 5 minutes
    });

    // 4. Return the token to the client
    return NextResponse.json({ token: signInToken.token });

  } catch (error) {
    console.error("SSO API error:", error);
    return NextResponse.json(
      { error: "Authentication failed. Invalid or expired Firebase token." },
      { status: 401 }
    );
  }
}