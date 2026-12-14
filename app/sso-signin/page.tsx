// indialeaguetables.com/app/sso-signin/page.tsx
"use client";

import { useSignIn } from "@clerk/nextjs/legacy";
import { useRouter, useSearchParams } from "next/navigation";
import { useEffect, useState } from "react";

export default function SSOSignInPage() {
  const { isLoaded, signIn, setActive } = useSignIn();
  const router = useRouter();
  const searchParams = useSearchParams();
  const token = searchParams.get("token");
  const [error, setError] = useState("");

  useEffect(() => {
    if (!isLoaded || !token) return;

    const completeSignIn = async () => {
      try {
        const result = await signIn.create({
          strategy: "ticket",
          ticket: token,
        });

        if (result.status === "complete") {
          await setActive({ session: result.createdSessionId });
          router.push("/dashboard"); // Redirect to your protected dashboard
        } else {
          setError("Sign-in was not completed. Please try again.");
        }
      } catch (err) {
        console.error("SSO sign-in error:", err);
        setError("Sign-in failed. The link may have expired.");
      }
    };

    completeSignIn();
  }, [isLoaded, token, signIn, setActive, router]);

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