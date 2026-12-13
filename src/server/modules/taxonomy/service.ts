import { asc, eq } from "drizzle-orm";
import { z } from "zod";
import { brandConfig } from "@/config/brand";
import type { AppDatabase } from "@/db";
import {
  categories,
  cities,
  localities,
  CATEGORY_ACCENTS,
  type CategoryAccent,
} from "@/db/schema";

export interface LocalitySummary {
  id: string;
  name: string;
  slug: string;
  latitude: number | null;
  longitude: number | null;
}

export interface CityWithLocalities {
  id: string;
  name: string;
  state: string;
  country: string;
  slug: string;
  timezone: string;
  isActive: boolean;
  isDefault: boolean;
  localities: LocalitySummary[];
}

export interface CategoryNode {
  id: string;
  name: string;
  slug: string;
  description: string | null;
  accentToken: CategoryAccent;
  iconName: string;
  sortOrder: number;
  subcategories: Omit<CategoryNode, "subcategories">[];
}

export async function getCitiesWithLocalities(
  db: AppDatabase,
  includeInactive = false,
): Promise<CityWithLocalities[]> {
  const cityRows = includeInactive
    ? await db.select().from(cities).orderBy(asc(cities.name))
    : await db
        .select()
        .from(cities)
        .where(eq(cities.isActive, true))
        .orderBy(asc(cities.name));

  const localityRows = await db
    .select()
    .from(localities)
    .where(eq(localities.isActive, true))
    .orderBy(asc(localities.sortOrder), asc(localities.name));

  const byCity = new Map<string, LocalitySummary[]>();
  for (const loc of localityRows) {
    const list = byCity.get(loc.cityId) ?? [];
    list.push({
      id: loc.id,
      name: loc.name,
      slug: loc.slug,
      latitude: loc.latitude,
      longitude: loc.longitude,
    });
    byCity.set(loc.cityId, list);
  }

  return cityRows.map((c) => ({
    id: c.id,
    name: c.name,
    state: c.state,
    country: c.country,
    slug: c.slug,
    timezone: c.timezone,
    isActive: c.isActive,
    isDefault: c.isDefault,
    localities: byCity.get(c.id) ?? [],
  }));
}

export async function getActiveCategoryTree(
  db: AppDatabase,
): Promise<CategoryNode[]> {
  const rows = await db
    .select()
    .from(categories)
    .where(eq(categories.isActive, true))
    .orderBy(asc(categories.sortOrder), asc(categories.name));

  const parents: CategoryNode[] = [];
  const childMap = new Map<string, Omit<CategoryNode, "subcategories">[]>();

  for (const row of rows) {
    if (!row.parentId) {
      parents.push({
        id: row.id,
        name: row.name,
        slug: row.slug,
        description: row.description,
        accentToken: row.accentToken,
        iconName: row.iconName,
        sortOrder: row.sortOrder,
        subcategories: [],
      });
    } else {
      const list = childMap.get(row.parentId) ?? [];
      list.push({
        id: row.id,
        name: row.name,
        slug: row.slug,
        description: row.description,
        accentToken: row.accentToken,
        iconName: row.iconName,
        sortOrder: row.sortOrder,
      });
      childMap.set(row.parentId, list);
    }
  }

  for (const parent of parents) {
    parent.subcategories = childMap.get(parent.id) ?? [];
  }

  return parents;
}

export function resolveCitySelection(
  allCities: CityWithLocalities[],
  requestedCitySlug?: string | null,
  requestedLocalitySlug?: string | null,
): {
  city: CityWithLocalities | null;
  locality: LocalitySummary | null;
} {
  const activeCities = allCities.filter((c) => c.isActive);
  const city =
    activeCities.find((c) => c.slug === requestedCitySlug) ??
    activeCities.find((c) => c.slug === brandConfig.defaultCitySlug) ??
    activeCities.find((c) => c.isDefault) ??
    activeCities[0] ??
    null;

  if (!city) {
    return { city: null, locality: null };
  }

  const locality =
    city.localities.find((l) => l.slug === requestedLocalitySlug) ?? null;

  return { city, locality };
}

export const createCategoryInputSchema = z.object({
  name: z.string().trim().min(2).max(60),
  slug: z
    .string()
    .trim()
    .min(2)
    .max(60)
    .regex(/^[a-z0-9-]+$/, "Use lowercase letters, numbers, and hyphens."),
  description: z.string().trim().min(6).max(200),
  accentToken: z.enum(CATEGORY_ACCENTS).default("teal"),
  iconName: z.string().trim().min(2).max(40).default("sparkles"),
  parentSlug: z.string().trim().optional(),
});

/**
 * Adds or updates an active discovery category dynamically without schema changes.
 */
export async function createMarketplaceCategory(
  db: AppDatabase,
  rawInput: unknown,
): Promise<{ id: string; slug: string; name: string }> {
  const input = createCategoryInputSchema.parse(rawInput);

  let parentId: string | null = null;
  if (input.parentSlug) {
    const [parent] = await db
      .select({ id: categories.id })
      .from(categories)
      .where(eq(categories.slug, input.parentSlug))
      .limit(1);
    if (!parent) {
      throw new Error(`Parent category "${input.parentSlug}" not found.`);
    }
    parentId = parent.id;
  }

  const [existing] = await db
    .select({ id: categories.id })
    .from(categories)
    .where(eq(categories.slug, input.slug))
    .limit(1);

  if (existing) {
    await db
      .update(categories)
      .set({
        name: input.name,
        description: input.description,
        accentToken: input.accentToken,
        iconName: input.iconName,
        parentId,
        isActive: true,
      })
      .where(eq(categories.id, existing.id));
    return { id: existing.id, slug: input.slug, name: input.name };
  }

  const [inserted] = await db
    .insert(categories)
    .values({
      name: input.name,
      slug: input.slug,
      description: input.description,
      accentToken: input.accentToken,
      iconName: input.iconName,
      parentId,
      isActive: true,
      sortOrder: 50,
    })
    .returning({ id: categories.id, slug: categories.slug, name: categories.name });

  return inserted!;
}

export const createLocalityInputSchema = z.object({
  citySlug: z.string().trim().min(2).max(64).default("vijayawada"),
  name: z.string().trim().min(2).max(80),
  slug: z
    .string()
    .trim()
    .min(2)
    .max(80)
    .regex(/^[a-z0-9-]+$/, "Use lowercase letters, numbers, and hyphens."),
  latitude: z.number().min(-90).max(90).nullable().optional(),
  longitude: z.number().min(-180).max(180).nullable().optional(),
});

/**
 * Adds or updates a city locality cleanly without schema changes.
 */
export async function createMarketplaceLocality(
  db: AppDatabase,
  rawInput: unknown,
): Promise<{ id: string; slug: string; name: string }> {
  const input = createLocalityInputSchema.parse(rawInput);

  const [cityRow] = await db
    .select({ id: cities.id })
    .from(cities)
    .where(eq(cities.slug, input.citySlug))
    .limit(1);

  if (!cityRow) {
    throw new Error(`City "${input.citySlug}" not found.`);
  }

  const [existing] = await db
    .select({ id: localities.id })
    .from(localities)
    .where(eq(localities.slug, input.slug))
    .limit(1);

  if (existing) {
    await db
      .update(localities)
      .set({
        name: input.name,
        cityId: cityRow.id,
        latitude: input.latitude ?? null,
        longitude: input.longitude ?? null,
        isActive: true,
      })
      .where(eq(localities.id, existing.id));
    return { id: existing.id, slug: input.slug, name: input.name };
  }

  const [inserted] = await db
    .insert(localities)
    .values({
      cityId: cityRow.id,
      name: input.name,
      slug: input.slug,
      latitude: input.latitude ?? null,
      longitude: input.longitude ?? null,
      isActive: true,
      sortOrder: 50,
    })
    .returning({ id: localities.id, slug: localities.slug, name: localities.name });

  return inserted!;
}
