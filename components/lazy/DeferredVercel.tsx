"use client";

import React from "react";
import { Analytics } from "@vercel/analytics/react";
import { SpeedInsights } from "@vercel/speed-insights/next";

export default function DeferredVercel() {
  const [ready, setReady] = React.useState(false);

  React.useEffect(() => {
    const onLoad = () => setReady(true);
    if (document.readyState === "complete") {
      const id = window.setTimeout(onLoad, 0);
      return () => window.clearTimeout(id);
    }
    window.addEventListener("load", onLoad, { once: true });
    return () => window.removeEventListener("load", onLoad);
  }, []);

  if (!ready) return null;
  return (
    <>
      <Analytics />
      <SpeedInsights />
    </>
  );
}

