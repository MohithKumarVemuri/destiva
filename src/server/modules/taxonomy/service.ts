import { asc, eq } from "drizzle-orm";
import { brandConfig } from "@/config/brand";
import type { AppDatabase } from "@/db";
import {
  categories,
  cities,
  localities,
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
