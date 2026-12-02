import type {
  HospitalFacility,
  HospitalSearchPreferences,
  Coordinates,
  FacilityType,
  BudgetCategory,
  GoogleMapsInfo,
} from '../../../types/hospital';

import type { HospitalDataProvider } from '../../hospitalService';

/**
 * OpenStreetMap Overpass API.
 *
 * This provider uses public OpenStreetMap healthcare data.
 * No Google API key or billing is required.
 */

// Uses the private NextGIS Overpass endpoint from the backend .env file.
// Never expose or log the API key.

interface OsmElement {
  type: 'node' | 'way' | 'relation';
  id: number;

  lat?: number;
  lon?: number;

  center?: {
    lat?: number;
    lon?: number;
  };

  tags?: Record<string, string>;
}

interface OverpassResponse {
  elements?: OsmElement[];
}

/**
 * Converts OSM facility information into our application's facility type.
 */
function mapFacilityType(tags: Record<string, string>): FacilityType {
  const amenity = (tags.amenity || '').toLowerCase();
  const healthcare = (tags.healthcare || '').toLowerCase();

  if (amenity === 'hospital') {
    return 'HOSPITAL';
  }

  if (
    healthcare === 'rehabilitation' ||
    healthcare === 'physiotherapist'
  ) {
    return 'REHABILITATION_CENTER';
  }

  if (
    amenity === 'clinic' ||
    healthcare === 'clinic'
  ) {
    return 'CLINIC';
  }

  if (
    amenity === 'doctors' ||
    healthcare === 'doctor'
  ) {
    return 'MEDICAL_CENTER';
  }

  return 'OTHER';
}

/**
 * Extracts coordinates from an OSM element.
 */
function getCoordinates(element: OsmElement): Coordinates | null {
  let latitude: number | undefined;
  let longitude: number | undefined;

  if (
    typeof element.lat === 'number' &&
    typeof element.lon === 'number'
  ) {
    latitude = element.lat;
    longitude = element.lon;
  } else if (
    element.center &&
    typeof element.center.lat === 'number' &&
    typeof element.center.lon === 'number'
  ) {
    latitude = element.center.lat;
    longitude = element.center.lon;
  }

  if (
    typeof latitude !== 'number' ||
    typeof longitude !== 'number' ||
    isNaN(latitude) ||
    isNaN(longitude)
  ) {
    return null;
  }

  return {
    latitude,
    longitude,
  };
}

/**
 * Builds a readable address from OpenStreetMap tags.
 */

function buildAddress(tags: Record<string, string>): string {
  const parts = [
    tags['addr:housenumber'],
    tags['addr:street'],
    tags['addr:suburb'],
    tags['addr:city'] || tags['addr:town'] || tags['addr:village'],
    tags['addr:state'],
    tags['addr:postcode'],
  ].filter(
    (value): value is string =>
      typeof value === 'string' && value.trim().length > 0
  );

  if (parts.length > 0) {
    return [...new Set(parts)].join(', ');
  }

  return tags['addr:full']?.trim() || 'Address not available from OpenStreetMap';
}

async function reverseGeocode(
  coordinates: Coordinates
): Promise<string | undefined> {
  try {
    const url =
      `https://nominatim.openstreetmap.org/reverse?format=jsonv2` +
      `&lat=${encodeURIComponent(coordinates.latitude)}` +
      `&lon=${encodeURIComponent(coordinates.longitude)}`;

    const response = await fetch(url, {
      headers: {
        Accept: 'application/json',
        'User-Agent': 'Tele-Rehabilitation-System/1.0',
      },
    });

    if (!response.ok) {
      return undefined;
    }

    const data = (await response.json()) as {
      display_name?: string;
    };

    return data.display_name?.trim() || undefined;
  } catch {
    return undefined;
  }
}


/**
 * Builds Google Maps links from coordinates.
 *
 * These links do not require the Google Places API.
 */
function buildMapsInfo(
  name: string,
  coordinates: Coordinates
): GoogleMapsInfo {
  const destination = `${coordinates.latitude},${coordinates.longitude}`;

  const googleMapsUrl =
    `https://www.google.com/maps/search/?api=1&query=` +
    `${encodeURIComponent(name)}@${coordinates.latitude},${coordinates.longitude}`;

  const directionsUrl =
    `https://www.google.com/maps/dir/?api=1&destination=` +
    encodeURIComponent(destination);

  return {
    placeId: `osm-${name}-${coordinates.latitude}-${coordinates.longitude}`,
    googleMapsUrl,
    directionsUrl,
  };
}

/**
 * Safely extracts specialty information.
 */
function extractSpecialty(
  tags: Record<string, string>,
  preferredSpecialty?: string
): {
  availableSpecialties: string[];
  matchedSpecialty?: string;
} {
  const specialties: string[] = [];

  const name = (
    `${tags.name || ''} ${tags.description || ''} ${tags.healthcare || ''}`
  ).toLowerCase();

  if (
    name.includes('physiotherapy') ||
    name.includes('physiotherapist') ||
    name.includes('physical therapy')
  ) {
    specialties.push('Physiotherapy');
  }

  if (
    name.includes('rehabilitation') ||
    name.includes('rehab')
  ) {
    specialties.push('Rehabilitation');
  }

  if (
    name.includes('orthopedic') ||
    name.includes('orthopaedic') ||
    name.includes('ortho')
  ) {
    specialties.push('Orthopedics');
  }

  if (
    name.includes('cardiology') ||
    name.includes('cardiac')
  ) {
    specialties.push('Cardiology');
  }

  if (
    name.includes('neurology') ||
    name.includes('neurological')
  ) {
    specialties.push('Neurology');
  }

  if (
    name.includes('pediatric') ||
    name.includes('paediatric') ||
    name.includes('children')
  ) {
    specialties.push('Pediatrics');
  }

  const target = preferredSpecialty?.trim().toLowerCase();

  const matchedSpecialty = target
    ? specialties.find(
        (specialty) =>
          specialty.toLowerCase() === target ||
          specialty.toLowerCase().includes(target) ||
          target.includes(specialty.toLowerCase())
      )
    : undefined;

  return {
    availableSpecialties: specialties,
    matchedSpecialty,
  };
}

/**
 * Maps an OpenStreetMap element into HospitalFacility.
 */
async function mapOsmElementToHospitalFacility(
  element: OsmElement,
  preferences: HospitalSearchPreferences
): Promise<HospitalFacility | null> {
    const tags = element.tags || {};
    const name = tags.name?.trim();

    if (!name) {
        return null;
    }

    // Reject generic names that do not identify a real facility.
    const genericNames = new Set([
        'physio',
        'physiotherapy',
        'rehab',
        'rehabilitation',
        'clinic',
        'hospital',
        'medical center',
        'medical centre',
    ]);

    if (genericNames.has(name.toLowerCase())) {
        return null;
    }

  const coordinates = getCoordinates(element);

  if (!coordinates) {
    return null;
  }

  

  const city =
    tags['addr:city'] ||
    tags['addr:town'] ||
    tags['addr:village'] ||
    '';

  const state = tags['addr:state'] || '';

  const postalCode =
    tags['addr:postcode'] || '';

  const facilityType = mapFacilityType(tags);

  let address = buildAddress(tags);

  if (address === 'Address not available from OpenStreetMap') {
    address =
      (await reverseGeocode(coordinates)) ||
      'Address not available from OpenStreetMap';
  }

  
  // Skip facilities that are not identified as healthcare providers.
    if (facilityType === 'OTHER') {
    return null;
    }

  const specialtyInfo = extractSpecialty(
    tags,
    preferences.preferredSpecialty
  );

    // Keep only facilities with an identified physiotherapy specialty.
    const requestedSpecialty =
        preferences.preferredSpecialty?.toLowerCase() || '';

    if (
        requestedSpecialty.includes('physio') &&
        !specialtyInfo.availableSpecialties.includes('Physiotherapy')
    ) {
        return null;
    }

  const hasEmergencyCare =
    tags.emergency === 'yes'
      ? true
      : tags.emergency === 'no'
        ? false
        : null;

  return {
    id: `osm-${element.type}-${element.id}`,

    name,

    type: facilityType,

    address,

    city,

    state,

    postalCode,

    coordinates,

    phoneNumber:
      tags.phone ||
      tags['contact:phone'] ||
      undefined,

    website:
      tags.website ||
      tags['contact:website'] ||
      undefined,

    suitability: {
      availableSpecialties:
        specialtyInfo.availableSpecialties,

      matchedSpecialty:
        specialtyInfo.matchedSpecialty,

      hasEmergencyCare,

      suitabilitySummary:
        specialtyInfo.matchedSpecialty
          ? `Matched specialty: ${specialtyInfo.matchedSpecialty}`
          : undefined,
    },

    budgetCategory:
      'UNKNOWN' as BudgetCategory,

    estimatedCost:
      undefined,

    rating:
      undefined,

    reviewCount:
      undefined,

    mapsInfo:
      buildMapsInfo(name, coordinates),

    isVerifiedPlaceData:
      false,
  };
}

/**
 * Builds an Overpass query around the user's coordinates.
 */


function buildOverpassQuery(
  coordinates: Coordinates,
  preferences: HospitalSearchPreferences
): string {
  const latitude = coordinates.latitude;
  const longitude = coordinates.longitude;
  const radius = 5000;

  const specialty =
    preferences.preferredSpecialty?.toLowerCase() || '';

  const emergency =
    preferences.requireEmergencyCare === true ||
    preferences.urgencyLevel?.toUpperCase() === 'EMERGENCY';

  const isPhysiotherapySearch =
    specialty.includes('physio') ||
    specialty.includes('rehab');

  const filters = [
    // General hospitals, clinics and doctors.
    `nwr["amenity"~"hospital|clinic|doctors"](around:${radius},${latitude},${longitude});`,
    `nwr["healthcare"~"hospital|clinic|doctor"](around:${radius},${latitude},${longitude});`,
  ];

  // Additional physiotherapy and rehabilitation matches.
  if (isPhysiotherapySearch) {
    filters.push(
      `nwr["healthcare"~"physiotherapist|rehabilitation"](around:${radius},${latitude},${longitude});`,
      `nwr["name"~"physio|physiotherapy|rehab|rehabilitation",i](around:${radius},${latitude},${longitude});`
    );
  }

  if (emergency) {
    filters.push(
      `nwr["emergency"="yes"](around:${radius},${latitude},${longitude});`
    );
  }

  return `
[out:json][timeout:50];
(
  ${filters.join('\n')}
);
out center tags;
`;
}



/**
 * Calls the public Overpass API.
 */

/**
 * Calls the NextGIS Overpass API.
 * The private endpoint is read from the backend environment.
 */
async function requestOverpass(
  query: string,
  timeoutMs = 60000
): Promise<OverpassResponse> {
  const url = process.env.NEXTGIS_OVERPASS_URL?.trim();

  if (!url) {
    throw new Error(
      'NextGIS configuration is missing. Check NEXTGIS_OVERPASS_URL in the backend .env file.'
    );
  }

  let endpoint: URL;

  try {
    endpoint = new URL(url);

    if (
      endpoint.protocol !== 'https:' ||
      endpoint.hostname !== 'overpass.nextgis.com' ||
      !endpoint.pathname.endsWith('/api/interpreter')
    ) {
      throw new Error('Invalid endpoint');
    }
  } catch {
    throw new Error(
      'NEXTGIS_OVERPASS_URL is not a valid NextGIS Overpass endpoint.'
    );
  }

  const controller = new AbortController();

  const timeoutId = setTimeout(
    () => controller.abort(),
    timeoutMs
  );

  try {
    const response = await fetch(endpoint.toString(), {
      method: 'POST',
      headers: {
        'Content-Type': 'application/x-www-form-urlencoded',
        Accept: 'application/json',
      },
      body: `data=${encodeURIComponent(query)}`,
      signal: controller.signal,
    });

    if (!response.ok) {
      throw new Error(
        `NextGIS Overpass request failed with HTTP ${response.status}.`
      );
    }

    const data = (await response.json()) as OverpassResponse;

    if (!Array.isArray(data.elements)) {
      throw new Error(
        'NextGIS returned an invalid Overpass response.'
      );
    }

    return data;
  } catch (error: unknown) {
    if (error instanceof Error && error.name === 'AbortError') {
      throw new Error(
        `NextGIS Overpass request timed out after ${timeoutMs}ms.`
      );
    }

    throw error;
  } finally {
    clearTimeout(timeoutId);
  }
}


/**
 * OpenStreetMap healthcare provider.
 *
 * Uses the user's already-captured coordinates.
 * No API key is required.
 */
export class OsmHospitalProvider
  implements HospitalDataProvider {

  async fetchNearbyFacilities(
    preferences: HospitalSearchPreferences
  ): Promise<HospitalFacility[]> {
    console.log('[OSM PROVIDER] fetchNearbyFacilities executed');

    const coordinates =
      preferences.location?.coordinates;

    if (
      !coordinates ||
      typeof coordinates.latitude !== 'number' ||
      typeof coordinates.longitude !== 'number' ||
      isNaN(coordinates.latitude) ||
      isNaN(coordinates.longitude)
    ) {
      throw new Error(
        'Search location is required: valid geographic coordinates are needed.'
      );
    }

    const query =
      buildOverpassQuery(
        coordinates,
        preferences
      );

    console.log('[OSM PROVIDER] Sending Overpass request...');

    const response =
      await requestOverpass(query);

    console.log(
      `[OSM PROVIDER] Overpass response received. Elements: ${response.elements?.length ?? 0}`,
    );
    if (
      !response.elements ||
      !Array.isArray(response.elements)
    ) {
      return [];
    }

    const seenIds = new Set<string>();

    const facilities: HospitalFacility[] = [];

    for (
      const element of response.elements
    ) {
      console.log('[OSM PROVIDER] Starting facility mapping...');
      const facility =
        await mapOsmElementToHospitalFacility(
          element,
          preferences
        );

      if (
        facility &&
        !seenIds.has(facility.id)
      ) {
        seenIds.add(facility.id);
        facilities.push(facility);
      }
    }

    console.log(
      `[OSM PROVIDER] Facility mapping completed. Facilities: ${facilities.length}`,
    );

    return facilities;
  }
}

export const hospitalProvider =
  new OsmHospitalProvider();

export default OsmHospitalProvider;