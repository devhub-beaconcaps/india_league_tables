// indialeaguetables.com/app/sso-signin/page.tsx
"use client";

import { useSignIn } from "@clerk/nextjs/legacy";
import { useAuth, useClerk } from "@clerk/nextjs";
import { useRouter, useSearchParams } from "next/navigation";
import { useEffect, useState, useRef } from "react";

export default function SSOSignInPage() {
  const { isLoaded, signIn, setActive } = useSignIn();
  const { isSignedIn } = useAuth();
  const { signOut } = useClerk();
  const router = useRouter();
  const searchParams = useSearchParams();
  const token = searchParams.get("token");
  const [error, setError] = useState("");
  const hasStarted = useRef(false);

  useEffect(() => {
    if (!isLoaded || !token || hasStarted.current) return;
    hasStarted.current = true;

    const completeSignIn = async () => {
      try {
        // 🔑 Step 1: Clear any existing Clerk session first
        if (isSignedIn) {
          await signOut(); // signs out of all sessions on this client
        }

        // 🔑 Step 2: Now consume the ticket
        const result = await signIn.create({
          strategy: "ticket",
          ticket: token,
        });

        if (result.status === "complete") {
          await setActive({ session: result.createdSessionId });
          router.push("/dashboard");
        } else {
          setError("Sign-in was not completed. Please try again.");
        }
      } catch (err) {
        console.error("SSO sign-in error:", err);
        setError("Sign-in failed. The link may have expired.");
      }
    };

    completeSignIn();
  }, [isLoaded, token, isSignedIn, signOut, signIn, setActive, router]);

  return (
    <div className="min-h-screen flex items-center justify-center">
      <div className="text-center">
        {error ? (
          <p className="text-red-500">{error}</p>
        ) : (
          <p>Signing you in, please wait...</p>
        )}
      </div>
    </div>
  );
}