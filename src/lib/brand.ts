export const BRAND = {
  name: "TrdX",
  tagline: "The competitive arena for traders.",
  description:
    "Ten-minute blind historical replay battles. Live Elo, post-match debriefs and a fair-play composite score. Skill, not luck.",
  /** Public address, without a trailing slash. Read at build time. */
  url: (process.env.NEXT_PUBLIC_SITE_URL || "https://trdx.app").replace(/\/+$/, ""),
  /** Shown on the legal pages when set. Read at build time. */
  contactEmail: process.env.NEXT_PUBLIC_CONTACT_EMAIL || null,
} as const;

/** The bare domain, for share cards and previews. */
export const SITE_HOST = BRAND.url.replace(/^https?:\/\//, "");
