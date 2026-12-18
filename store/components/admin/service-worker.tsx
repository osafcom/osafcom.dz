"use client";

import { useEffect } from "react";

/** Registers the Hub's service worker (offline screen) once the page runs over HTTPS. */
export function ServiceWorker() {
  useEffect(() => {
    if ("serviceWorker" in navigator && window.isSecureContext) {
      navigator.serviceWorker.register("/hub-sw.js", { scope: "/admin", updateViaCache: "none" }).catch(() => {});
    }
  }, []);
  return null;
}
