import type { MetadataRoute } from "next";
import { CATALOGUE_SAREES, getSareeBySlug } from "@/content/catalogue";
import { RAIL_PIECES } from "@/content/rail";

export default function sitemap(): MetadataRoute.Sitemap {
  const baseUrl = process.env.NEXT_PUBLIC_SITE_URL || "http://localhost:3000";
  const staticRoutes = [
    "",
    "/catalogue",
    "/visit-the-store",
    "/contact",
    "/shipping",
    "/returns",
    "/terms",
    "/privacy",
  ].map((route) => ({
    url: `${baseUrl}${route}`,
    lastModified: new Date(),
  }));

  const sareeRoutes = CATALOGUE_SAREES.map((s) => ({
    url: `${baseUrl}/sarees/${s.slug}`,
    lastModified: new Date(),
  }));

  const railPieceRoutes = RAIL_PIECES.filter((p) => !getSareeBySlug(p.slug)).map((p) => ({
    url: `${baseUrl}/pieces/${p.slug}`,
    lastModified: new Date(),
  }));

  return [...staticRoutes, ...sareeRoutes, ...railPieceRoutes];
}
