export interface MapProviderLinks {
  googleMapsUrl: string;
  appleMapsUrl: string | null;
  mapplsUrl: string | null;
}

/**
 * Builds free, zero-API-key external map links from verified event coordinates or a custom map URL.
 */
export function buildVenueMapLinks(options: {
  mapUrl?: string | null;
  latitude?: number | null;
  longitude?: number | null;
  label?: string | null;
}): MapProviderLinks | null {
  const { mapUrl, latitude, longitude, label } = options;
  const hasCoords =
    typeof latitude === "number" &&
    Number.isFinite(latitude) &&
    typeof longitude === "number" &&
    Number.isFinite(longitude);

  if (!mapUrl && !hasCoords) {
    return null;
  }

  if (hasCoords) {
    const coords = `${latitude},${longitude}`;
    const encodedQuery = encodeURIComponent(label ? `${label} (${coords})` : coords);
    return {
      googleMapsUrl:
        mapUrl ?? `https://www.google.com/maps/search/?api=1&query=${coords}`,
      appleMapsUrl: `https://maps.apple.com/?ll=${coords}&q=${encodedQuery}`,
      mapplsUrl: `https://maps.mappls.com/@${coords},16z`,
    };
  }

  return {
    googleMapsUrl: mapUrl!,
    appleMapsUrl: null,
    mapplsUrl: null,
  };
}

export interface TicketWaypointLinks {
  googleMapsUrl: string;
  directionsUrl: string;
  appleMapsUrl: string | null;
  mapplsUrl: string | null;
  coordinateLabel: string | null;
  hasExactCoordinates: boolean;
}

/**
 * Builds rich waypoint & turn-by-turn navigation links for digital passes,
 * preferring verified coordinates or custom map URL and falling back to formatted venue query.
 */
export function buildTicketWaypointLinks(options: {
  mapUrl?: string | null;
  latitude?: number | null;
  longitude?: number | null;
  venueName: string;
  address?: string | null;
  cityName?: string | null;
}): TicketWaypointLinks {
  const { mapUrl, latitude, longitude, venueName, address, cityName } = options;
  const hasCoords =
    typeof latitude === "number" &&
    Number.isFinite(latitude) &&
    typeof longitude === "number" &&
    Number.isFinite(longitude);

  const fullTextQuery = [venueName, address, cityName]
    .filter((v): v is string => Boolean(v && v.trim().length > 0))
    .join(", ");

  if (hasCoords) {
    const coords = `${latitude},${longitude}`;
    const latDir = latitude >= 0 ? "N" : "S";
    const lngDir = longitude >= 0 ? "E" : "W";
    const coordinateLabel = `${Math.abs(latitude).toFixed(4)}° ${latDir} · ${Math.abs(longitude).toFixed(4)}° ${lngDir}`;
    const encodedLabel = encodeURIComponent(fullTextQuery || coords);

    return {
      googleMapsUrl:
        mapUrl ?? `https://www.google.com/maps/search/?api=1&query=${coords}`,
      directionsUrl: `https://www.google.com/maps/dir/?api=1&destination=${coords}`,
      appleMapsUrl: `https://maps.apple.com/?ll=${coords}&q=${encodedLabel}`,
      mapplsUrl: `https://maps.mappls.com/@${coords},16z`,
      coordinateLabel,
      hasExactCoordinates: true,
    };
  }

  const encodedPlace = encodeURIComponent(fullTextQuery || venueName);
  return {
    googleMapsUrl:
      mapUrl ?? `https://www.google.com/maps/search/?api=1&query=${encodedPlace}`,
    directionsUrl: `https://www.google.com/maps/dir/?api=1&destination=${encodedPlace}`,
    appleMapsUrl: null,
    mapplsUrl: null,
    coordinateLabel: null,
    hasExactCoordinates: false,
  };
}
