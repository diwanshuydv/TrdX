import type { MetadataRoute } from "next";
import { BRAND } from "@/lib/brand";

export default function robots(): MetadataRoute.Robots {
  return {
    rules: { userAgent: "*", allow: "/", disallow: ["/api/", "/arena/", "/settings", "/profile", "/reset"] },
    sitemap: `${BRAND.url}/sitemap.xml`,
  };
}
