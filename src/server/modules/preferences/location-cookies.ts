import { cookies } from "next/headers";
import { getServerEnv } from "@/config/env";
import type { AppDatabase } from "@/db";
import {
  CITY_COOKIE_NAME,
  LOCALITY_COOKIE_NAME,
  type SessionContext,
} from "@/server/modules/auth/session";
import {
  getCitiesWithLocalities,
  resolveCitySelection,
  type CityWithLocalities,
  type LocalitySummary,
} from "@/server/modules/taxonomy/service";

export async function getLocationCookieValues(): Promise<{
  citySlug: string | null;
  localitySlug: string | null;
}> {
  const cookieStore = await cookies();
  return {
    citySlug: cookieStore.get(CITY_COOKIE_NAME)?.value ?? null,
    localitySlug: cookieStore.get(LOCALITY_COOKIE_NAME)?.value ?? null,
  };
}

export async function resolveActiveLocationContext(
  db: AppDatabase,
  session: SessionContext | null,
): Promise<{
  allCities: CityWithLocalities[];
  selectedCity: CityWithLocalities | null;
  selectedLocality: LocalitySummary | null;
}> {
  const [allCities, cookieLoc] = await Promise.all([
    getCitiesWithLocalities(db, true),
    getLocationCookieValues(),
  ]);

  const requestedCitySlug =
    cookieLoc.citySlug ?? session?.user.citySlug ?? null;
  const requestedLocalitySlug = cookieLoc.citySlug
    ? cookieLoc.localitySlug
    : (cookieLoc.localitySlug ?? session?.user.localitySlug ?? null);

  const { city, locality } = resolveCitySelection(
    allCities,
    requestedCitySlug,
    requestedLocalitySlug,
  );

  return {
    allCities,
    selectedCity: city,
    selectedLocality: locality,
  };
}

export async function setLocationCookies(
  citySlug: string,
  localitySlug: string | null,
): Promise<void> {
  const cookieStore = await cookies();
  const isProd = getServerEnv().NODE_ENV === "production";
  const maxAge = 60 * 60 * 24 * 90;

  cookieStore.set(CITY_COOKIE_NAME, citySlug, {
    httpOnly: true,
    sameSite: "lax",
    secure: isProd,
    path: "/",
    maxAge,
  });

  if (localitySlug) {
    cookieStore.set(LOCALITY_COOKIE_NAME, localitySlug, {
      httpOnly: true,
      sameSite: "lax",
      secure: isProd,
      path: "/",
      maxAge,
    });
  } else {
    cookieStore.delete(LOCALITY_COOKIE_NAME);
  }
}
