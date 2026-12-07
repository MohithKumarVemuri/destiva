import { and, eq } from "drizzle-orm";
import { z } from "zod";
import type { AppDatabase } from "@/db";
import { cities, localities, profiles } from "@/db/schema";
import { trackGrowthEvent } from "@/server/modules/growth/analytics";

export const updateLocationSchema = z.object({
  citySlug: z.string().trim().min(1, "City is required").max(80),
  localitySlug: z.string().trim().max(80).nullable().optional(),
});

export class LocationPreferenceError extends Error {
  public readonly statusCode: number;

  constructor(message: string, statusCode = 400) {
    super(message);
    this.name = "LocationPreferenceError";
    this.statusCode = statusCode;
  }
}

export async function updateLocationPreference(
  db: AppDatabase,
  rawInput: z.infer<typeof updateLocationSchema>,
  userId?: string,
): Promise<{
  city: { id: string; name: string; slug: string };
  locality: { id: string; name: string; slug: string } | null;
}> {
  const input = updateLocationSchema.parse(rawInput);

  const [cityRow] = await db
    .select({
      id: cities.id,
      name: cities.name,
      slug: cities.slug,
      isActive: cities.isActive,
    })
    .from(cities)
    .where(eq(cities.slug, input.citySlug))
    .limit(1);

  if (!cityRow || !cityRow.isActive) {
    throw new LocationPreferenceError(
      "Selected city is not active yet.",
      400,
    );
  }

  let selectedLocality: { id: string; name: string; slug: string } | null = null;
  if (input.localitySlug) {
    const [locRow] = await db
      .select({
        id: localities.id,
        name: localities.name,
        slug: localities.slug,
      })
      .from(localities)
      .where(
        and(
          eq(localities.cityId, cityRow.id),
          eq(localities.slug, input.localitySlug),
          eq(localities.isActive, true),
        ),
      )
      .limit(1);

    if (!locRow) {
      throw new LocationPreferenceError(
        "Selected locality was not found for this city.",
        400,
      );
    }
    selectedLocality = locRow;
  }

  if (userId) {
    await db
      .update(profiles)
      .set({
        cityId: cityRow.id,
        localityId: selectedLocality?.id ?? null,
        updatedAt: new Date(),
      })
      .where(eq(profiles.userId, userId));
  }

  await trackGrowthEvent(db, {
    eventName: "city_switched",
    userId: userId ?? null,
    citySlug: cityRow.slug,
    entityType: "city",
    entityId: cityRow.id,
    metadata: { localitySlug: selectedLocality?.slug ?? null },
  });

  return {
    city: { id: cityRow.id, name: cityRow.name, slug: cityRow.slug },
    locality: selectedLocality,
  };
}
