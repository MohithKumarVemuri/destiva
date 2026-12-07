import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  buildTicketWaypointLinks,
  buildVenueMapLinks,
} from "@/lib/maps/links";

describe("Venue Map Links Helper", () => {
  it("builds Google Maps, Apple Maps, and Mappls India links from coordinates without OpenStreetMap", () => {
    const links = buildVenueMapLinks({
      latitude: 16.5262,
      longitude: 80.6012,
      label: "Bhavanipuram Berm Park, Vijayawada",
    });

    assert.ok(links);
    assert.equal(
      links.googleMapsUrl,
      "https://www.google.com/maps/search/?api=1&query=16.5262,80.6012",
    );
    assert.ok(links.appleMapsUrl?.startsWith("https://maps.apple.com/?ll=16.5262,80.6012"));
    assert.equal(links.mapplsUrl, "https://maps.mappls.com/@16.5262,80.6012,16z");
  });

  it("preserves custom mapUrl when coordinates are absent and returns null when empty", () => {
    assert.equal(buildVenueMapLinks({}), null);

    const custom = buildVenueMapLinks({
      mapUrl: "https://maps.google.com/?q=Vijayawada",
    });
    assert.deepEqual(custom, {
      googleMapsUrl: "https://maps.google.com/?q=Vijayawada",
      appleMapsUrl: null,
      mapplsUrl: null,
    });
  });

  it("builds ticket waypoint Google Maps & turn-by-turn route links with coordinate and text fallbacks", () => {
    const gpsWaypoint = buildTicketWaypointLinks({
      latitude: 16.4998,
      longitude: 80.6545,
      venueName: "Benz Circle Box Turf Arena",
      address: "Benz Circle, Vijayawada",
      cityName: "Vijayawada",
    });
    assert.equal(gpsWaypoint.hasExactCoordinates, true);
    assert.equal(gpsWaypoint.coordinateLabel, "16.4998° N · 80.6545° E");
    assert.equal(
      gpsWaypoint.googleMapsUrl,
      "https://www.google.com/maps/search/?api=1&query=16.4998,80.6545",
    );
    assert.equal(
      gpsWaypoint.directionsUrl,
      "https://www.google.com/maps/dir/?api=1&destination=16.4998,80.6545",
    );

    const textWaypoint = buildTicketWaypointLinks({
      venueName: "MG Road Rooftop",
      address: "MG Road",
      cityName: "Vijayawada",
    });
    assert.equal(textWaypoint.hasExactCoordinates, false);
    assert.ok(textWaypoint.googleMapsUrl.includes("google.com/maps/search/?api=1&query="));
    assert.ok(textWaypoint.directionsUrl.includes("google.com/maps/dir/?api=1&destination="));
  });
});
