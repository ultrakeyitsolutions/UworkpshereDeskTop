"use client";
import { useEffect, useState } from "react";

export default function UpdateBanner() {
  const [show, setShow] = useState(false);

  useEffect(() => {
    const check = async () => {
      try {
        const res = await fetch("/api/version", { cache: "no-store" });
        if (!res.ok) return;
        const { id } = await res.json();
        if (id && id !== process.env.NEXT_PUBLIC_BUILD_ID) setShow(true);
      } catch {
        // Offline or mid-deploy: try again at the next check.
      }
    };
    check();
    const timer = setInterval(check, 60_000);
    window.addEventListener("focus", check);
    return () => {
      clearInterval(timer);
      window.removeEventListener("focus", check);
    };
  }, []);

  if (!show) return null;
  return (
    <button
      type="button"
      onClick={() => window.location.reload()}
      className="fixed bottom-4 right-4 z-50 rounded-lg bg-blue-700 px-4 py-3 text-white shadow-lg"
    >
      New update available. Click to install
    </button>
  );
}
