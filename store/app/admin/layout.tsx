import type { Metadata, Viewport } from "next";
import { ServiceWorker } from "@/components/admin/service-worker";
import "../globals.css";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: { default: "OSAFCOM Hub", template: "%s · OSAFCOM Hub" },
  robots: { index: false, follow: false },
  // Installable on a phone ("Add to Home Screen"): see public/hub.webmanifest.
  manifest: "/hub.webmanifest",
  applicationName: "OSAFCOM Hub",
  appleWebApp: { capable: true, title: "OSAFCOM Hub", statusBarStyle: "black-translucent" },
};

export const viewport: Viewport = { themeColor: "#131317", viewportFit: "cover" };

export default function AdminRoot({ children }: LayoutProps<"/admin">) {
  return (
    <html lang="fr">
      <body className="adm font-sans antialiased">
        {children}
        <ServiceWorker />
      </body>
    </html>
  );
}
