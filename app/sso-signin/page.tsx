// indialeaguetables.com/app/sso-signin/page.tsx
"use client";

import { useSignIn } from "@clerk/nextjs/legacy";
import { useAuth, useClerk } from "@clerk/nextjs";
import { useSearchParams } from "next/navigation";
import { useEffect, useState, useRef } from "react";

export default function SSOSignInPage() {
  const { isLoaded, signIn, setActive } = useSignIn();
  const { isSignedIn } = useAuth();
  const { signOut } = useClerk();
  const searchParams = useSearchParams();
  const token = searchParams.get("token");
  const [error, setError] = useState("");
  const hasStarted = useRef(false);

  useEffect(() => {
    if (!isLoaded || !token || hasStarted.current) return;
    hasStarted.current = true;

    const completeSignIn = async () => {
      try {
        if (isSignedIn) {
          await signOut();
        }

        const result = await signIn.create({
          strategy: "ticket",
          ticket: token,
        });

        if (result.status === "complete") {
          await setActive({ session: result.createdSessionId });

          // 🔑 HARD navigation — NOT router.push()
          // Forces Clerk client to boot fresh from the new cookie
          window.location.replace("/dashboard");
          return;
        } else {
          setError("Sign-in was not completed. Please try again.");
        }
      } catch (err) {
        console.error("SSO sign-in error:", err);
        setError("Sign-in failed. The link may have expired.");
      }
    };

    completeSignIn();
  }, [isLoaded, token, isSignedIn, signOut, signIn, setActive]);

  return (
    <div className="min-h-screen flex items-center justify-center">
      <div className="text-center">
        {error ? (
          <p className="text-red-500">{error}</p>
        ) : (
          <>
            <div className="w-8 h-8 border-2 border-[#7C3AED] border-t-transparent rounded-full animate-spin mx-auto mb-3" />
            <p className="text-sm text-gray-500 dark:text-gray-400">
              Signing you in...
            </p>
          </>
        )}
      </div>
    </div>
  );
}