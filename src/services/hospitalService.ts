/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import type {
  BudgetCategory,
  Coordinates,
  DistanceInfo,
  DistanceUnit,
  GoogleMapsInfo,
  HospitalFacility,
  HospitalRecommendationItem,
  HospitalSearchError,
  HospitalSearchErrorCode,
  HospitalSearchPreferences,
  HospitalSearchResultList,
  HospitalSortPreference,
  SearchLocationInput,
  UrgencyLevel,
} from '../types/hospital';

// Radius of the Earth in kilometers and statute miles
const EARTH_RADIUS_KM = 6371;
const KM_TO_MILES = 0.621371;
const EARTH_RADIUS_MILES = EARTH_RADIUS_KM * KM_TO_MILES;

/**
 * Converts degrees to radians.
 */
function toRadians(degrees: number): number {
  return (degrees * Math.PI) / 180;
}

/**
 * Calculates the great-circle distance between two geographic coordinates
 * using the Haversine formula.
 *
 * @param origin - The starting coordinates.
 * @param destination - The destination coordinates.
 * @param unit - The unit of distance, either 'km' or 'mi' (defaults to 'km').
 * @returns DistanceInfo containing the numerical value and distance unit.
 */
export function calculateHaversineDistance(
  origin: Coordinates,
  destination: Coordinates,
  unit: DistanceUnit = 'km'
): DistanceInfo {
  const dLat = toRadians(destination.latitude - origin.latitude);
  const dLon = toRadians(destination.longitude - origin.longitude);

  const lat1 = toRadians(origin.latitude);
  const lat2 = toRadians(destination.latitude);

  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.sin(dLon / 2) * Math.sin(dLon / 2) * Math.cos(lat1) * Math.cos(lat2);

  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  const radius = unit === 'mi' ? EARTH_RADIUS_MILES : EARTH_RADIUS_KM;
  const rawDistance = radius * c;

  // Round to one decimal place for consistent display and comparison
  const value = Math.round(rawDistance * 10) / 10;

  return {
    value,
    unit,
  };
}

/**
 * Validates whether latitude and longitude are defined, valid numbers,
 * and within standard geographic limits.
 */
export function hasUsableCoordinates(
  coordinates?: Coordinates | null
): coordinates is Coordinates {
  if (!coordinates) {
    return false;
  }
  const { latitude, longitude } = coordinates;
  return (
    typeof latitude === 'number' &&
    typeof longitude === 'number' &&
    !Number.isNaN(latitude) &&
    !Number.isNaN(longitude) &&
    latitude >= -90 &&
    latitude <= 90 &&
    longitude >= -180 &&
    longitude <= 180
  );
}

/**
 * Validates whether a text address query contains sufficient search detail.
 */
export function hasUsableAddress(location?: SearchLocationInput | null): boolean {
  if (!location) {
    return false;
  }
  if (location.address && location.address.trim().length > 0) {
    return true;
  }
  if (location.postalCode && location.postalCode.trim().length > 0) {
    return true;
  }
  if (
    location.city &&
    location.city.trim().length > 0 &&
    location.state &&
    location.state.trim().length > 0
  ) {
    return true;
  }
  return false;
}

/**
 * Validates the user's location input to ensure either coordinates or
 * a structured address is provided for discovery.
 */
export function validateSearchLocation(
  location?: SearchLocationInput | null
): { isValid: boolean; error?: HospitalSearchErrorCode; message?: string } {
  if (!location) {
    return {
      isValid: false,
      error: 'LOCATION_NOT_FOUND',
      message: 'No location details provided. Please specify coordinates or an address.',
    };
  }

  const hasCoords = hasUsableCoordinates(location.coordinates);
  const hasAddr = hasUsableAddress(location);

  if (!hasCoords && !hasAddr) {
    return {
      isValid: false,
      error: 'LOCATION_NOT_FOUND',
      message: 'Please provide either GPS coordinates or a valid street address, city, or postal code.',
    };
  }

  return { isValid: true };
}

/**
 * Specialty matching result details.
 */
export interface SpecialtyMatchResult {
  isMatch: boolean;
  score: number; // 0 to 1
  matchedSpecialty?: string;
  reason?: string;
}

/**
 * Normalizes specialty strings for safe case-insensitive comparison.
 */
function normalizeSpecialtyString(specialty: string): string {
  return specialty
    .toLowerCase()
    .replace(/[^\w\s]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

/**
 * Evaluates whether a facility's departments or specialties match the requested medical specialty.
 * Does not make clinical diagnoses; only matches directory taxonomy and facility offerings.
 */
export function matchMedicalSpecialty(
  preferredSpecialty?: string,
  facilitySpecialties?: string[],
  facilityMatchedSpecialty?: string
): SpecialtyMatchResult {
  if (!preferredSpecialty || preferredSpecialty.trim().length === 0) {
    return {
      isMatch: true,
      score: 0.7,
      reason: 'General medical and rehabilitation care available',
    };
  }

  const normalizedPreferred = normalizeSpecialtyString(preferredSpecialty);

  // Check pre-matched specialty from provider metadata
  if (facilityMatchedSpecialty) {
    const normalizedMatched = normalizeSpecialtyString(facilityMatchedSpecialty);
    if (
      normalizedMatched === normalizedPreferred ||
      normalizedMatched.includes(normalizedPreferred) ||
      normalizedPreferred.includes(normalizedMatched)
    ) {
      return {
        isMatch: true,
        score: 1.0,
        matchedSpecialty: facilityMatchedSpecialty,
        reason: `Matched specialty: ${facilityMatchedSpecialty}`,
      };
    }
  }

  if (!facilitySpecialties || facilitySpecialties.length === 0) {
    return {
      isMatch: false,
      score: 0.2,
      reason: 'No documented specialty information for this facility',
    };
  }

  // Exact or containment match across available specialties
  for (const specialty of facilitySpecialties) {
    const normalized = normalizeSpecialtyString(specialty);
    if (normalized === normalizedPreferred) {
      return {
        isMatch: true,
        score: 1.0,
        matchedSpecialty: specialty,
        reason: `Department matches requested specialty: ${specialty}`,
      };
    }
  }

  for (const specialty of facilitySpecialties) {
    const normalized = normalizeSpecialtyString(specialty);
    if (normalized.includes(normalizedPreferred) || normalizedPreferred.includes(normalized)) {
      return {
        isMatch: true,
        score: 0.85,
        matchedSpecialty: specialty,
        reason: `Department closely relates to: ${specialty}`,
      };
    }
  }

  return {
    isMatch: false,
    score: 0.1,
    reason: `Requested specialty (${preferredSpecialty}) is not listed among available departments`,
  };
}

/**
 * Budget compatibility evaluation result.
 */
export interface BudgetMatchResult {
  isCompatible: boolean;
  score: number; // 0 to 1
  reason: string;
}

/**
 * Evaluates facility budget category compatibility against user budget preferences.
 * Does NOT guarantee final medical bills or claim exact treatment prices.
 */
export function matchBudgetPreference(
  userBudget?: BudgetCategory,
  facilityBudget?: BudgetCategory
): BudgetMatchResult {
  const facilityCategory = facilityBudget ?? 'UNKNOWN';
  const preference = userBudget ?? 'FLEXIBLE';

  if (preference === 'FLEXIBLE') {
    return {
      isCompatible: true,
      score: 0.8,
      reason:
        facilityCategory === 'UNKNOWN'
          ? 'Flexible budget preference; pricing tier unconfirmed'
          : `Compatible with flexible budget (${facilityCategory.replace('_', ' ').toLowerCase()})`,
    };
  }

  if (preference === 'BUDGET_FRIENDLY') {
    if (facilityCategory === 'BUDGET_FRIENDLY') {
      return {
        isCompatible: true,
        score: 1.0,
        reason: 'Classified as budget-friendly tier',
      };
    }

    return {
      isCompatible: false,
      score: 0.0,
      reason:
        'Facility is not confirmed to be within the selected budget-friendly tier',
    };
  }

  if (preference === 'MODERATE') {
    if (
      facilityCategory === 'BUDGET_FRIENDLY' ||
      facilityCategory === 'MODERATE'
    ) {
      return {
        isCompatible: true,
        score: facilityCategory === 'MODERATE' ? 1.0 : 0.9,
        reason:
          facilityCategory === 'MODERATE'
            ? 'Matches moderate budget tier'
            : 'Lower-cost than the selected moderate budget tier',
      };
    }

    return {
      isCompatible: false,
      score: 0.0,
      reason:
        'Facility is not confirmed to be within the selected moderate budget tier',
    };
  }

  // User preference is UNKNOWN: neutral compatibility
  return {
    isCompatible: true,
    score: 0.5,
    reason: 'Unspecified budget preference; verify insurance and fee schedules directly',
  };
}

/**
 * Evaluates emergency care capability against clinical urgency and preference requirements.
 * Triage urgency must never be compromised simply to favor a cheaper or closer facility.
 */
export function evaluateEmergencySuitability(
  hasEmergencyCare?: boolean | null,
  requireEmergencyCare?: boolean,
  urgencyLevel?: UrgencyLevel
): { isSuitable: boolean; score: number; reason?: string } {
  const isEmergencyNeeded =
    requireEmergencyCare === true || urgencyLevel === 'EMERGENCY';

  if (isEmergencyNeeded) {
    if (hasEmergencyCare === true) {
      return {
        isSuitable: true,
        score: 1.0,
        reason: '24/7 Emergency care department available',
      };
    }
    if (hasEmergencyCare === false) {
      return {
        isSuitable: false,
        score: 0.0,
        reason: 'No emergency care department; unsuitable for emergency evaluation',
      };
    }
    return {
      isSuitable: true,
      score: 0.4,
      reason: 'Emergency department availability not confirmed by directory',
    };
  }

  if (urgencyLevel === 'URGENT') {
    if (hasEmergencyCare === true) {
      return {
        isSuitable: true,
        score: 0.9,
        reason: 'Emergency / urgent capability available for prompt intervention',
      };
    }
    return {
      isSuitable: true,
      score: 0.7,
      reason: 'Urgent evaluation recommended; verify same-day walk-in availability',
    };
  }

  // Routine or prompt evaluation
  return {
    isSuitable: true,
    score: 0.7,
    reason: undefined,
  };
}

/**
 * Calculates a normalized recommendation score (0 to 100) and compiles transparent reasons.
 */
export function calculateRecommendationScore(params: {
  facility: HospitalFacility;
  distance?: DistanceInfo;
  maxDistance?: DistanceInfo;
  specialtyMatch: SpecialtyMatchResult;
  budgetMatch: BudgetMatchResult;
  emergencyEvaluation: { isSuitable: boolean; score: number; reason?: string };
  urgencyLevel?: UrgencyLevel;
}): { score: number; reasons: string[] } {
  const {
    facility,
    distance,
    maxDistance,
    specialtyMatch,
    budgetMatch,
    emergencyEvaluation,
    urgencyLevel,
  } = params;

  const reasons: string[] = [];

  // 1. Specialty suitability weight: 35 points
  const specialtyScore = specialtyMatch.score * 35;
  if (specialtyMatch.reason && specialtyMatch.score >= 0.7) {
    reasons.push(specialtyMatch.reason);
  }

  // 2. Emergency capability weight: 25 points when urgent/emergency, 10 points otherwise
  const isUrgentContext = urgencyLevel === 'EMERGENCY' || urgencyLevel === 'URGENT';
  const emergencyWeight = isUrgentContext ? 25 : 10;
  const emergencyScore = emergencyEvaluation.score * emergencyWeight;
  if (emergencyEvaluation.reason) {
    reasons.push(emergencyEvaluation.reason);
  }

  // 3. Proximity score weight: 20 points
  let distanceScore = 10; // Default when distance is uncomputed
  if (distance) {
    const limit = maxDistance ? maxDistance.value : 50;
    const ratio = Math.min(distance.value / limit, 1.0);
    // Linear decay based on distance up to max range
    distanceScore = Math.max(0, 20 * (1.0 - ratio * 0.75));
    reasons.push(`${distance.value} ${distance.unit} away`);
  }

  // 4. Budget compatibility weight: 10 points (non-urgent) or 5 points (urgent)
  const budgetWeight = isUrgentContext ? 5 : 10;
  const budgetScore = budgetMatch.score * budgetWeight;
  if (budgetMatch.reason && budgetMatch.isCompatible) {
    reasons.push(budgetMatch.reason);
  }

  // 5. Verified rating weight: 10 points (normalized from 5-star rating)
  let ratingScore = 5;
  if (facility.rating && facility.rating > 0) {
    const normalizedRating = Math.min(Math.max(facility.rating / 5, 0), 1);
    ratingScore = normalizedRating * (isUrgentContext ? 5 : 10);
    if (facility.rating >= 4.0) {
      const reviewText = facility.reviewCount ? ` (${facility.reviewCount} reviews)` : '';
      reasons.push(`High patient rating: ${facility.rating.toFixed(1)}/5${reviewText}`);
    }
  }

  if (facility.isVerifiedPlaceData) {
    reasons.push('Verified healthcare provider directory record');
  }

  const rawTotal = specialtyScore + emergencyScore + distanceScore + budgetScore + ratingScore;
  const score = Math.min(100, Math.max(0, Math.round(rawTotal)));

  return {
    score,
    reasons,
  };
}

/**
 * Generates a safe Google Maps place search URL without requiring scraping.
 */
export function buildGoogleMapsSearchUrl(facility: {
  name: string;
  address?: string;
  city?: string;
  coordinates?: Coordinates;
  mapsInfo?: GoogleMapsInfo;
}): string {
  if (facility.mapsInfo?.googleMapsUrl) {
    return facility.mapsInfo.googleMapsUrl;
  }

  const baseUrl = 'https://www.google.com/maps/search/?api=1';

  if (facility.mapsInfo?.placeId) {
    return `${baseUrl}&query=${encodeURIComponent(facility.name)}&query_place_id=${encodeURIComponent(
      facility.mapsInfo.placeId
    )}`;
  }

  if (hasUsableCoordinates(facility.coordinates)) {
    return `${baseUrl}&query=${facility.coordinates.latitude},${facility.coordinates.longitude}`;
  }

  const fullQuery = [facility.name, facility.address, facility.city]
    .filter(Boolean)
    .join(', ');

  return `${baseUrl}&query=${encodeURIComponent(fullQuery || facility.name)}`;
}

/**
 * Generates a safe Google Maps turn-by-turn directions URL from user origin to destination.
 */
export function buildGoogleMapsDirectionsUrl(
  destination: {
    name: string;
    coordinates?: Coordinates;
    address?: string;
    mapsInfo?: GoogleMapsInfo;
  },
  origin?: SearchLocationInput
): string {
  if (destination.mapsInfo?.directionsUrl) {
    return destination.mapsInfo.directionsUrl;
  }

  const baseUrl = 'https://www.google.com/maps/dir/?api=1';
  let destinationQuery = '';

  if (destination.mapsInfo?.placeId) {
    destinationQuery = `&destination=${encodeURIComponent(destination.name)}&destination_place_id=${encodeURIComponent(
      destination.mapsInfo.placeId
    )}`;
  } else if (hasUsableCoordinates(destination.coordinates)) {
    destinationQuery = `&destination=${destination.coordinates.latitude},${destination.coordinates.longitude}`;
  } else {
    destinationQuery = `&destination=${encodeURIComponent(destination.address || destination.name)}`;
  }

  let originQuery = '';
  if (origin) {
    if (hasUsableCoordinates(origin.coordinates)) {
      originQuery = `&origin=${origin.coordinates.latitude},${origin.coordinates.longitude}`;
    } else if (origin.address) {
      originQuery = `&origin=${encodeURIComponent(origin.address)}`;
    }
  }

  return `${baseUrl}${destinationQuery}${originQuery}`;
}

/**
 * Sorts recommendation items according to the requested criteria.
 */
export function sortHospitalRecommendations(
  items: HospitalRecommendationItem[],
  sortBy: HospitalSortPreference = 'SUITABILITY'
): HospitalRecommendationItem[] {
  const cloned = [...items];

  return cloned.sort((a, b) => {
    switch (sortBy) {
      case 'DISTANCE': {
        const distA = a.distance?.value ?? Number.MAX_SAFE_INTEGER;
        const distB = b.distance?.value ?? Number.MAX_SAFE_INTEGER;
        if (distA !== distB) {
          return distA - distB;
        }
        return b.recommendationScore - a.recommendationScore;
      }

      case 'RATING': {
        const ratingA = a.facility.rating ?? 0;
        const ratingB = b.facility.rating ?? 0;
        if (ratingB !== ratingA) {
          return ratingB - ratingA;
        }
        return b.recommendationScore - a.recommendationScore;
      }

      case 'BUDGET': {
        const budgetWeights: Record<BudgetCategory, number> = {
          BUDGET_FRIENDLY: 3,
          MODERATE: 2,
          FLEXIBLE: 1,
          UNKNOWN: 0,
        };
        const weightA = budgetWeights[a.facility.budgetCategory] ?? 0;
        const weightB = budgetWeights[b.facility.budgetCategory] ?? 0;
        if (weightB !== weightA) {
          return weightB - weightA;
        }
        return b.recommendationScore - a.recommendationScore;
      }

      case 'SUITABILITY':
      default: {
        if (b.recommendationScore !== a.recommendationScore) {
          return b.recommendationScore - a.recommendationScore;
        }
        const distA = a.distance?.value ?? Number.MAX_SAFE_INTEGER;
        const distB = b.distance?.value ?? Number.MAX_SAFE_INTEGER;
        return distA - distB;
      }
    }
  });
}

/**
 * Pure business logic function that filters, scores, and ranks an existing list of facilities
 * against user preferences without invoking external APIs.
 *
 * @param facilities - Array of facilities obtained from an external data provider or repository.
 * @param preferences - Search preferences including location, budget, specialty, and urgency.
 * @returns Ranked array of HospitalRecommendationItem.
 */
export function processAndRankFacilities(
  facilities: HospitalFacility[],
  preferences: HospitalSearchPreferences
): HospitalRecommendationItem[] {
  const {
    location,
    preferredSpecialty,
    budgetPreference,
    maxDistance,
    requireEmergencyCare,
    urgencyLevel,
    sortBy,
  } = preferences;

  const userCoords = hasUsableCoordinates(location.coordinates)
    ? location.coordinates
    : undefined;

  const targetUnit: DistanceUnit = maxDistance?.unit ?? 'km';

  const processedItems: HospitalRecommendationItem[] = [];

  for (const facility of facilities) {
    // 1. Calculate distance if both origin and destination coordinates are available
    let distanceInfo: DistanceInfo = { value: 0, unit: targetUnit };
    const facilityHasCoords = hasUsableCoordinates(facility.coordinates);

    if (userCoords && facilityHasCoords) {
      distanceInfo = calculateHaversineDistance(
        userCoords,
        facility.coordinates,
        targetUnit
      );

      // Filter out facilities beyond requested max distance
      if (maxDistance && maxDistance.value > 0) {
        if (distanceInfo.value > maxDistance.value) {
          continue;
        }
      }
    }

    // 2. Specialty / care-type matching
    const isGeneralCareRequest =
      preferredSpecialty === 'General Hospital / Urgent Care';

    const isEmergencyCareRequest =
      preferredSpecialty === 'Emergency Department';

    let specialtyMatch: SpecialtyMatchResult;

    if (isGeneralCareRequest) {
      specialtyMatch = {
        isMatch: true,
        score: 0.8,
        reason: 'General hospital or urgent-care facility',
      };
    } else if (isEmergencyCareRequest) {
      specialtyMatch = {
        isMatch: true,
        score: 0.8,
        reason: 'Emergency department search requested',
      };
    } else {
      specialtyMatch = matchMedicalSpecialty(
        preferredSpecialty,
        facility.suitability?.availableSpecialties,
        facility.suitability?.matchedSpecialty
      );
    }

    if (preferredSpecialty && !specialtyMatch.isMatch) {
      continue;
    }

    // 3. Budget matching
    const budgetMatch = matchBudgetPreference(
      budgetPreference,
      facility.budgetCategory
    );

    if (budgetPreference && !budgetMatch.isCompatible) {
      continue;
    }

    // 4. Emergency capability evaluation
    const emergencyEval = evaluateEmergencySuitability(
      facility.suitability?.hasEmergencyCare,
      requireEmergencyCare,
      urgencyLevel
    );

    // If emergency care is strictly required and facility definitively does not have it, omit
    if (
      (requireEmergencyCare || urgencyLevel === 'EMERGENCY') &&
      emergencyEval.isSuitable === false
    ) {
      continue;
    }

    // 5. Calculate recommendation score
    const { score, reasons } = calculateRecommendationScore({
      facility,
      distance: userCoords && facilityHasCoords ? distanceInfo : undefined,
      maxDistance,
      specialtyMatch,
      budgetMatch,
      emergencyEvaluation: emergencyEval,
      urgencyLevel,
    });

    // 6. Ensure Maps URLs are properly populated
    const enrichedFacility: HospitalFacility = {
      ...facility,
      mapsInfo: {
        ...facility.mapsInfo,
        googleMapsUrl: buildGoogleMapsSearchUrl(facility),
        directionsUrl: buildGoogleMapsDirectionsUrl(facility, location),
      },
    };

    processedItems.push({
      facility: enrichedFacility,
      distance: distanceInfo,
      recommendationScore: score,
      recommendationReasons: reasons,
      matchedSpecialty: specialtyMatch.matchedSpecialty,
    });
  }

  return sortHospitalRecommendations(processedItems, sortBy);
}

/**
 * Interface contract for external healthcare place data providers.
 * Real implementations (such as Google Places via a secure backend proxy) implement this interface.
 */
export interface HospitalDataProvider {
  fetchNearbyFacilities(
    preferences: HospitalSearchPreferences
  ): Promise<HospitalFacility[]>;
}

/**
 * Searches for nearby hospitals and clinics matching clinical and logistical preferences.
 *
 * Designed for production safety:
 * - If no external data provider is supplied or configured, returns a safe 'SERVICE_UNAVAILABLE' error.
 * - Does NOT return fake or hallucinated hospital data.
 * - Sanitizes and validates user search parameters prior to lookup.
 *
 * @param preferences - Search criteria provided by user and AI clinical triage.
 * @param provider - Optional external data provider instance.
 * @returns Comprehensive HospitalSearchResultList object.
 */
export async function searchNearbyHospitals(
  preferences: HospitalSearchPreferences,
  provider?: HospitalDataProvider
): Promise<HospitalSearchResultList> {
  const timestamp = new Date().toISOString();

  // Validate search location input
  const locationValidation = validateSearchLocation(preferences.location);
  if (!locationValidation.isValid) {
    const error: HospitalSearchError = {
      code: locationValidation.error ?? 'LOCATION_NOT_FOUND',
      message: locationValidation.message ?? 'Invalid location input.',
    };
    return {
      status: 'ERROR',
      urgencyLevel: preferences.urgencyLevel,
      totalFound: 0,
      recommendations: [],
      error,
      executedPreferences: preferences,
      timestamp,
    };
  }

  // Guard against missing external data provider
  if (!provider) {
    const error: HospitalSearchError = {
      code: 'SERVICE_UNAVAILABLE',
      message:
        'Hospital search directory service is currently unconfigured. A secure backend healthcare provider API integration is required.',
    };
    return {
      status: 'ERROR',
      urgencyLevel: preferences.urgencyLevel,
      totalFound: 0,
      recommendations: [],
      error,
      executedPreferences: preferences,
      timestamp,
    };
  }

  try {
    const rawFacilities = await provider.fetchNearbyFacilities(preferences);

    if (!rawFacilities || rawFacilities.length === 0) {
      return {
        status: 'EMPTY',
        urgencyLevel: preferences.urgencyLevel,
        totalFound: 0,
        recommendations: [],
        executedPreferences: preferences,
        timestamp,
      };
    }

    const rankedRecommendations = processAndRankFacilities(
      rawFacilities,
      preferences
    );

    if (rankedRecommendations.length === 0) {
      return {
        status: 'EMPTY',
        urgencyLevel: preferences.urgencyLevel,
        totalFound: 0,
        recommendations: [],
        executedPreferences: preferences,
        timestamp,
      };
    }

    return {
      status: 'SUCCESS',
      urgencyLevel: preferences.urgencyLevel,
      totalFound: rankedRecommendations.length,
      recommendations: rankedRecommendations,
      executedPreferences: preferences,
      timestamp,
    };
  } catch (err: unknown) {
    const isNetworkError =
      err instanceof Error &&
      (err.message.toLowerCase().includes('network') ||
        err.message.toLowerCase().includes('fetch') ||
        err.message.toLowerCase().includes('connection'));

    const error: HospitalSearchError = {
      code: isNetworkError ? 'NETWORK_ERROR' : 'UNKNOWN_ERROR',
      message:
        err instanceof Error
          ? err.message
          : 'An unexpected error occurred while searching for healthcare facilities.',
      details: err,
    };

    return {
      status: 'ERROR',
      urgencyLevel: preferences.urgencyLevel,
      totalFound: 0,
      recommendations: [],
      error,
      executedPreferences: preferences,
      timestamp,
    };
  }
}