/**
 * Configurable brand and product identity.
 * Product name, mark, and taglines remain configurable via environment variables.
 */

export interface BrandConfig {
  name: string;
  shortMark: string;
  tagline: string;
  supportingLine: string;
  defaultCitySlug: string;
  supportEmail: string;
  themeColor: string;
  backgroundColor: string;
}

const configuredName =
  process.env.NEXT_PUBLIC_APP_NAME?.trim() || "DESTIVA";

const configuredTagline =
  process.env.NEXT_PUBLIC_APP_TAGLINE?.trim() ||
  "Your City. Your Next Experience.";

const configuredSupportingLine =
  process.env.NEXT_PUBLIC_APP_SUPPORTING_LINE?.trim() ||
  "Discover. Connect. Experience.";

const configuredCitySlug =
  process.env.NEXT_PUBLIC_DEFAULT_CITY_SLUG?.trim() || "vijayawada";

export const brandConfig: BrandConfig = {
  name: configuredName,
  shortMark: configuredName.slice(0, 1).toUpperCase(),
  tagline: configuredTagline,
  supportingLine: configuredSupportingLine,
  defaultCitySlug: configuredCitySlug,
  supportEmail: "hello@destiva.in",
  themeColor: "#153D32",
  backgroundColor: "#F7F5EF",
};
