import type { Metadata } from "next";
import "@fontsource-variable/inter";
import "./globals.css";
import { BRAND } from "@/config/brand";
import { BagWishlistDrawers } from "@/components/BagWishlistDrawers";
import { JellyRibbon } from "@/components/JellyRibbon";

const siteUrl = process.env.NEXT_PUBLIC_SITE_URL || "http://localhost:3000";

export const metadata: Metadata = {
  metadataBase: new URL(siteUrl),
  title: {
    default: `${BRAND.name} — ${BRAND.shortTag}`,
    template: `%s · ${BRAND.name}`,
  },
  description:
    "ARUVI — Silk for the woven divine. An interactive silk saree house experience where everything on the page behaves like cloth.",
  robots: BRAND.isDemoDeployment
    ? { index: false, follow: false }
    : { index: true, follow: true },
  openGraph: {
    title: `${BRAND.name} — ${BRAND.shortTag}`,
    description:
      "Silk for the woven divine. Explore hanging silks, six curtained arches, styled looks, and a custom loom.",
    type: "website",
    images: [
      {
        url: "/media/og-image.png",
        width: 1200,
        height: 630,
        alt: "ARUVI Silk House",
      },
    ],
  },
  twitter: {
    card: "summary_large_image",
    title: `${BRAND.name} — ${BRAND.shortTag}`,
    description: "Silk for the woven divine.",
    images: ["/media/og-image.png"],
  },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en">
      <body className="antialiased bg-white text-[#15110d]">
        {children}
        <BagWishlistDrawers />
        <JellyRibbon />
      </body>
    </html>
  );
}
