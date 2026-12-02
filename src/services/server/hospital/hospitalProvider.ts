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
 * Google Places API (New) Text Search endpoint.
 * Reference: https://places.googleapis.com/v1/places:searchText
 */
const PLACES_TEXT_SEARCH_URL = 'https://places.googleapis.com/v1/places:searchText';

/**
 * Explicit FieldMask for Google Places API (New).
 * Requests only the fields required for facility discovery, contact, coordinates,
 * ratings, and Google Maps deep links.
 */
const GOOGLE_PLACES_FIELD_MASK = [
  'places.id',
  'places.displayName',
  'places.formattedAddress',
  'places.location',
  'places.types',
  'places.addressComponents',
  'places.primaryType',
  'places.primaryTypeDisplayName',
  'places.rating',
  'places.userRatingCount',
  'places.googleMapsUri',
  'places.websiteUri',
  'places.nationalPhoneNumber',
  'places.internationalPhoneNumber',
].join(',');

/**
 * Shape of individual place objects returned by Google Places API (New)
 */
interface GooglePlaceItem {
  id?: string;
  displayName?: {
    text?: string;
    languageCode?: string;
  };
  formattedAddress?: string;

  addressComponents?: Array<{
    types?: string[];
    longText?: string;
    shortText?: string;
  }>;

  location?: {
    latitude?: number;
    longitude?: number;
  };
  types?: string[];
  primaryType?: string;
  primaryTypeDisplayName?: {
    text?: string;
    languageCode?: string;
  };
  rating?: number;
  userRatingCount?: number;
  googleMapsUri?: string;
  websiteUri?: string;
  nationalPhoneNumber?: string;
  internationalPhoneNumber?: string;
}

/**
 * Shape of response returned by places:searchText
 */
interface GooglePlacesSearchResponse {
  places?: GooglePlaceItem[];
  nextPageToken?: string;
}

/**
 * Safely retrieves and validates the Google Maps API key from backend environment variables.
 * Never exposes the key to client or logs.
 */
function getGoogleApiKey(): string {
  const apiKey = process.env.GOOGLE_MAPS_API_KEY;
  if (!apiKey || apiKey.trim() === '') {
    throw new Error(
      'GOOGLE_MAPS_API_KEY environment variable is not configured. Google Places API (New) requires a valid server-side API key.'
    );
  }
  return apiKey.trim();
}

/**
 * Builds an appropriate text search query for healthcare facilities based on user preferences.
 * Incorporates specialty and urgency/emergency needs without fabricating clinical capability.
 */
function buildSearchQuery(preferences: HospitalSearchPreferences): string {
  const queryParts: string[] = [];

  const isEmergency =
    preferences.requireEmergencyCare === true ||
    (typeof preferences.urgencyLevel === 'string' &&
      preferences.urgencyLevel.toUpperCase() === 'EMERGENCY');

  const isUrgent =
    typeof preferences.urgencyLevel === 'string' &&
    preferences.urgencyLevel.toUpperCase() === 'URGENT';

  if (isEmergency) {
    queryParts.push('hospital emergency department emergency room');
  } else if (isUrgent) {
    queryParts.push('hospital urgent care medical center clinic');
  } else if (
    preferences.preferredSpecialty &&
    preferences.preferredSpecialty.trim()
  ) {
    queryParts.push(
      `${preferences.preferredSpecialty.trim()} hospital or clinic`
    );
  } else {
    queryParts.push('hospital medical center clinic');
  }

  // If coordinates are absent, incorporate textual location into query
  const hasCoordinates =
    preferences.location?.coordinates &&
    typeof preferences.location.coordinates.latitude === 'number' &&
    typeof preferences.location.coordinates.longitude === 'number' &&
    !isNaN(preferences.location.coordinates.latitude) &&
    !isNaN(preferences.location.coordinates.longitude);

  if (!hasCoordinates && preferences.location) {
    const loc = preferences.location;
    const textComponents = [loc.address, loc.city, loc.state, loc.postalCode]
      .filter((part): part is string => typeof part === 'string' && part.trim().length > 0)
      .map((part) => part.trim());

    if (textComponents.length > 0) {
      queryParts.push(`near ${textComponents.join(', ')}`);
    }
  }

  return queryParts.join(' ');
}

/**
 * Builds optional location bias object using user coordinates if valid.
 */
function buildLocationBias(
  coordinates?: Coordinates
): { circle: { center: { latitude: number; longitude: number }; radius: number } } | undefined {
  if (
    !coordinates ||
    typeof coordinates.latitude !== 'number' ||
    typeof coordinates.longitude !== 'number' ||
    isNaN(coordinates.latitude) ||
    isNaN(coordinates.longitude)
  ) {
    return undefined;
  }

  // Validate latitude and longitude bounds
  if (
    coordinates.latitude < -90 ||
    coordinates.latitude > 90 ||
    coordinates.longitude < -180 ||
    coordinates.longitude > 180
  ) {
    return undefined;
  }

  // 30km radius bias around user coordinates
  return {
    circle: {
      center: {
        latitude: coordinates.latitude,
        longitude: coordinates.longitude,
      },
      radius: 30000.0,
    },
  };
}

/**
 * Maps Google place types to the application's FacilityType enum conservatively.
 * If data is ambiguous, falls back to 'OTHER' rather than assuming unsupported classifications.
 */
function mapFacilityType(primaryType?: string, types?: string[]): FacilityType {
  const pType = (primaryType || '').toLowerCase();
  const allTypes = (types || []).map((t) => t.toLowerCase());

  if (pType === 'hospital' || allTypes.includes('hospital')) {
    return 'HOSPITAL';
  }
  if (
    pType === 'urgent_care_center' ||
    pType === 'urgent_care' ||
    allTypes.includes('urgent_care_center') ||
    allTypes.includes('urgent_care')
  ) {
    return 'URGENT_CARE';
  }
  if (
    pType === 'medical_center' ||
    allTypes.includes('medical_center')
  ) {
    return 'MEDICAL_CENTER';
  }
  if (
    pType === 'physiotherapist' ||
    pType === 'rehabilitation_center' ||
    allTypes.includes('physiotherapist') ||
    allTypes.includes('rehabilitation_center')
  ) {
    return 'REHABILITATION_CENTER';
  }
  if (
    pType === 'dental_clinic' ||
    pType === 'specialized_clinic' ||
    allTypes.includes('dental_clinic') ||
    allTypes.includes('specialized_clinic')
  ) {
    return 'SPECIALTY_CLINIC';
  }
  if (
    pType === 'clinic' ||
    pType === 'doctor' ||
    pType === 'general_practitioner' ||
    allTypes.includes('clinic') ||
    allTypes.includes('doctor') ||
    allTypes.includes('general_practitioner')
  ) {
    return 'CLINIC';
  }

  return 'OTHER';
}

/**
 * Maps emergency care capability strictly based on verified evidence in place types or explicit department name.
 * If unknown, returns null rather than fabricating availability.
 */
function mapEmergencyCapability(
  types?: string[],
  displayName?: string
): boolean | null {
  const typesArr = (types || []).map((t) => t.toLowerCase());

  const emergencyTypes = [
    'emergency_room',
    'trauma_center',
  ];

  if (emergencyTypes.some((type) => typesArr.includes(type))) {
    return true;
  }

  if (displayName) {
    const lowerName = displayName.toLowerCase();

    const emergencyNamePatterns = [
      'emergency room',
      'emergency department',
      'emergency dept',
      'trauma center',
      'trauma centre',
      'accident and emergency',
      'a&e',
    ];

    if (
      emergencyNamePatterns.some((pattern) =>
        lowerName.includes(pattern)
      )
    ) {
      return true;
    }
  }

  return null;
}

/**
 * Extracts specialties only when substantiated by official Google place types or official facility title.
 * Does not invent specialty offerings simply because a place matched a query string.
 */
function extractSpecialtyInformationSafely(
  types?: string[],
  displayName?: string,
  preferredSpecialty?: string
): { availableSpecialties: string[]; matchedSpecialty?: string } {
  const verifiedSpecialties: string[] = [];
  const typesArr = (types || []).map((t) => t.toLowerCase());
  const name = (displayName || '').toLowerCase();

  if (typesArr.includes('physiotherapist')) {
    verifiedSpecialties.push('Physiotherapy');
  }
  if (typesArr.includes('dentist') || typesArr.includes('dental_clinic')) {
    verifiedSpecialties.push('Dentistry');
  }

  const recognizedSpecialties: { pattern: RegExp; name: string }[] = [
    { pattern: /\b(orthopedic|orthopaedic|bone and joint|ortho)\b/i, name: 'Orthopedics' },
    { pattern: /\b(cardiology|heart institute|cardiac|cardiovascular)\b/i, name: 'Cardiology' },
    { pattern: /\b(pediatric|pediatrics|children'?s)\b/i, name: 'Pediatrics' },
    { pattern: /\b(neurology|neurological|brain institute|neuroscience)\b/i, name: 'Neurology' },
    { pattern: /\b(oncology|cancer center|cancer institute)\b/i, name: 'Oncology' },
    { pattern: /\b(dermatology|skin clinic|skin center)\b/i, name: 'Dermatology' },
    { pattern: /\b(ophthalmology|eye hospital|eye clinic|eye institute)\b/i, name: 'Ophthalmology' },
    { pattern: /\b(psychiatric|psychiatry|mental health|behavioral health)\b/i, name: 'Psychiatry' },
    { pattern: /\b(rehabilitation|rehab center|physical therapy)\b/i, name: 'Rehabilitation' },
    { pattern: /\b(maternity|women'?s health|obstetrics|gynecology|ob\/gyn)\b/i, name: 'Obstetrics & Gynecology' },
    { pattern: /\b(nephrology|kidney center|dialysis)\b/i, name: 'Nephrology' },
    { pattern: /\b(pulmonology|chest clinic|respiratory)\b/i, name: 'Pulmonology' },
    { pattern: /\b(gastroenterology|digestive health|gi clinic)\b/i, name: 'Gastroenterology' },
    { pattern: /\b(ent|ear,?\s*nose,?\s*and\s*throat|otolaryngology)\b/i, name: 'ENT' },
  ];

  for (const item of recognizedSpecialties) {
    if (item.pattern.test(name) && !verifiedSpecialties.includes(item.name)) {
      verifiedSpecialties.push(item.name);
    }
  }

  let matchedSpecialty: string | undefined = undefined;
  if (preferredSpecialty && preferredSpecialty.trim()) {
    const target = preferredSpecialty.trim().toLowerCase();
    const match = verifiedSpecialties.find(
      (spec) => spec.toLowerCase() === target || spec.toLowerCase().includes(target)
    );
    if (match) {
      matchedSpecialty = match;
    }
  }

  return {
    availableSpecialties: verifiedSpecialties,
    matchedSpecialty,
  };
}

/**
 * Normalizes a Google Place item into the application's HospitalFacility model.
 * Returns null if required essential fields (ID, name, coordinates, address) are missing.
 */
function mapGooglePlaceToHospitalFacility(
  place: GooglePlaceItem,
  preferences: HospitalSearchPreferences
): HospitalFacility | null {
  if (!place.id || typeof place.id !== 'string') {
    return null;
  }

  const rawPlaceId = place.id.trim();
  const placeId = rawPlaceId.startsWith('places/') ? rawPlaceId.slice(7) : rawPlaceId;

  const displayName = place.displayName?.text?.trim();
  if (!displayName) {
    return null;
  }

  const address = place.formattedAddress?.trim();
  if (!address) {
    return null;
  }

    const addressComponents = place.addressComponents ?? [];

    const getAddressComponent = (type: string): string => {
    const component = addressComponents.find((item) =>
        item.types?.includes(type)
    );

    return component?.longText?.trim() ?? '';
    };

    const city = getAddressComponent('locality');
    const state = getAddressComponent('administrative_area_level_1');
    const postalCode = getAddressComponent('postal_code');

  if (
    !place.location ||
    typeof place.location.latitude !== 'number' ||
    typeof place.location.longitude !== 'number' ||
    isNaN(place.location.latitude) ||
    isNaN(place.location.longitude)
  ) {
    return null;
  }

  const coordinates: Coordinates = {
    latitude: place.location.latitude,
    longitude: place.location.longitude,
  };

  const facilityType = mapFacilityType(place.primaryType, place.types);
  const hasEmergencyCare = mapEmergencyCapability(place.types, displayName);
  const specialtyInfo = extractSpecialtyInformationSafely(
    place.types,
    displayName,
    preferences.preferredSpecialty
  );

  // Deep-linking Google Maps and Universal Directions URL
  const googleMapsUrl =
    place.googleMapsUri ||
    `https://www.google.com/maps/place/?q=place_id:${encodeURIComponent(placeId)}`;
  const directionsUrl = `https://www.google.com/maps/dir/?api=1&destination=${coordinates.latitude},${coordinates.longitude}&destination_place_id=${encodeURIComponent(placeId)}`;

  const googleMaps: GoogleMapsInfo = {
    placeId,
    googleMapsUrl,
    directionsUrl,
  };

  const rating =
    typeof place.rating === 'number' && !isNaN(place.rating) ? place.rating : undefined;
  const reviewCount =
    typeof place.userRatingCount === 'number' && !isNaN(place.userRatingCount)
      ? place.userRatingCount
      : undefined;

  const phoneNumber =
    place.nationalPhoneNumber?.trim() ||
    place.internationalPhoneNumber?.trim() ||
    undefined;

  const website = place.websiteUri?.trim() || undefined;

  return {
    id: placeId,
    name: displayName,
    type: facilityType,
    address,
    city,
    state,
    postalCode,
    coordinates,
    phoneNumber,
    website,

    suitability: {
        availableSpecialties: specialtyInfo.availableSpecialties,
        matchedSpecialty: specialtyInfo.matchedSpecialty,
        hasEmergencyCare,
        suitabilitySummary:
        specialtyInfo.matchedSpecialty
            ? `Matched specialty: ${specialtyInfo.matchedSpecialty}`
            : undefined,
    },

    budgetCategory: 'UNKNOWN' as BudgetCategory,
    estimatedCost: undefined,

    rating,
    reviewCount,

    mapsInfo: googleMaps,

    isVerifiedPlaceData: true,
    };
}

/**
 * Executes HTTP request against Google Places API (New) with explicit timeout and error handling.
 */
async function requestGooglePlacesTextSearch(
  apiKey: string,
  requestBody: Record<string, unknown>,
  timeoutMs = 10000
): Promise<GooglePlacesSearchResponse> {
  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), timeoutMs);

  try {
    const response = await fetch(PLACES_TEXT_SEARCH_URL, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'X-Goog-Api-Key': apiKey,
        'X-Goog-FieldMask': GOOGLE_PLACES_FIELD_MASK,
      },
      body: JSON.stringify(requestBody),
      signal: controller.signal,
    });

    if (!response.ok) {
      let errorDetails = '';
      try {
        const errorJson = (await response.json()) as { error?: { message?: string } };
        if (errorJson?.error?.message) {
          errorDetails = `: ${errorJson.error.message}`;
        }
      } catch {
        // Fall back to HTTP status code if JSON parsing fails
      }

      switch (response.status) {
        case 400:
          throw new Error(`Google Places API Bad Request (400)${errorDetails}`);
        case 401:
          throw new Error(
            'Google Places API Authentication Failed (401): Invalid or unauthorized API key.'
          );
        case 403:
          throw new Error(
            `Google Places API Access Forbidden (403): Please ensure Places API (New) is enabled on your Google Cloud project${errorDetails}`
          );
        case 404:
          throw new Error('Google Places API Endpoint Not Found (404).');
        case 429:
          throw new Error(
            'Google Places API Rate Limit Exceeded (429): Quota exhausted or too many requests.'
          );
        default:
          if (response.status >= 500) {
            throw new Error(
              `Google Places API Upstream Service Error (${response.status})${errorDetails}`
            );
          }
          throw new Error(
            `Google Places API request failed with HTTP ${response.status}${errorDetails}`
          );
      }
    }

    const data = (await response.json()) as GooglePlacesSearchResponse;
    return data;
  } catch (error: unknown) {
    if (error instanceof Error) {
      if (error.name === 'AbortError') {
        throw new Error(`Google Places API request timed out after ${timeoutMs}ms.`);
      }
      throw error;
    }
    throw new Error('An unexpected network error occurred while contacting Google Places API.');
  } finally {
    clearTimeout(timeoutId);
  }
}

/**
 * Production implementation of HospitalDataProvider utilizing Google Places API (New).
 * Converts live healthcare place data to normalized HospitalFacility models.
 */
export class GooglePlacesHospitalProvider implements HospitalDataProvider {
  /**
   * Fetches real healthcare facilities matching user preferences from Google Places API (New).
   */
  async fetchNearbyFacilities(
    preferences: HospitalSearchPreferences
  ): Promise<HospitalFacility[]> {
    const apiKey = getGoogleApiKey();

    const coordinates = preferences.location?.coordinates;
    const hasCoordinates =
      coordinates &&
      typeof coordinates.latitude === 'number' &&
      typeof coordinates.longitude === 'number' &&
      !isNaN(coordinates.latitude) &&
      !isNaN(coordinates.longitude);

    const hasTextLocation = Boolean(
      preferences.location &&
        (preferences.location.address ||
          preferences.location.city ||
          preferences.location.state ||
          preferences.location.postalCode)
    );

    if (!hasCoordinates && !hasTextLocation) {
      throw new Error(
        'Search location is required: please provide valid geographic coordinates or a city/address.'
      );
    }

    const textQuery = buildSearchQuery(preferences);
    const locationBias = hasCoordinates ? buildLocationBias(coordinates) : undefined;

    const requestPayload: Record<string, unknown> = {
        textQuery,
        pageSize: 20,
        languageCode: 'en',
    };

    if (locationBias) {
      requestPayload.locationBias = locationBias;
    }

    const response = await requestGooglePlacesTextSearch(apiKey, requestPayload);

    if (!response.places || !Array.isArray(response.places) || response.places.length === 0) {
      return [];
    }

    const seenPlaceIds = new Set<string>();
    const facilities: HospitalFacility[] = [];

    for (const place of response.places) {
      const facility = mapGooglePlaceToHospitalFacility(place, preferences);
      if (facility && !seenPlaceIds.has(facility.id)) {
        seenPlaceIds.add(facility.id);
        facilities.push(facility);
      }
    }

    return facilities;
  }
}

/**
 * Default singleton provider instance for export
 */
export const hospitalProvider = new GooglePlacesHospitalProvider();
export default GooglePlacesHospitalProvider;