import type { MetadataRoute } from "next";
import { BRAND } from "@/lib/brand";

export default function sitemap(): MetadataRoute.Sitemap {
  return ["", "/leaderboard", "/tournaments", "/pricing", "/signup", "/login", "/privacy", "/terms"].map((path) => ({
    url: `${BRAND.url}${path}`,
  }));
}
