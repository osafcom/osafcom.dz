import type { Metadata } from "next";
import "../globals.css";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: { default: "OSAFCOM Hub", template: "%s · OSAFCOM Hub" },
  robots: { index: false, follow: false },
};

export default function AdminRoot({ children }: LayoutProps<"/admin">) {
  return (
    <html lang="fr">
      <body className="adm font-sans antialiased">{children}</body>
    </html>
  );
}
