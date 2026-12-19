// Plain JavaScript on purpose: `next start` would compile a .ts config on every start, which is slow and
// memory-hungry on a small server.

/** @type {import("next").NextConfig} */
const config = {
  poweredByHeader: false,
  turbopack: { root: import.meta.dirname },
  // Loaded from node_modules at run time: PDFKit reads its own data files.
  serverExternalPackages: ["pdfkit", "web-push"],
  // Product photos are sent through proxy.ts, which keeps only 10 MB of a request unless told
  // otherwise. Both limits stay above the 20 MB the product form accepts.
  experimental: { serverActions: { bodySizeLimit: "22mb" }, proxyClientMaxBodySize: "22mb" },
  async headers() {
    return [
      // Phones must always fetch the current service worker.
      { source: "/hub-sw.js", headers: [{ key: "Cache-Control", value: "no-cache, no-store, must-revalidate" }] },
      {
        source: "/:path*",
        headers: [
          { key: "X-Content-Type-Options", value: "nosniff" },
          { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
          { key: "X-Frame-Options", value: "SAMEORIGIN" },
        ],
      },
    ];
  },
};

export default config;
