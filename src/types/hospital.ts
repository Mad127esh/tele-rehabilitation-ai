/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

/**
 * Geographic coordinates for location-based operations.
 */
export interface Coordinates {
  latitude: number;
  longitude: number;
}

/**
 * Supported units of distance measurement.
 */
export type DistanceUnit = 'km' | 'mi';

/**
 * Location distance measurement relative to user position.
 */
export interface DistanceInfo {
  value: number;
  unit: DistanceUnit;
}

/**
 * Clinical and triage urgency levels.
 */
export type UrgencyLevel =
  | 'ROUTINE'
  | 'PROMPT_EVALUATION'
  | 'URGENT'
  | 'EMERGENCY';

/**
 * Classification of healthcare facilities.
 */
export type FacilityType =
  | 'HOSPITAL'
  | 'CLINIC'
  | 'MEDICAL_CENTER'
  | 'REHABILITATION_CENTER'
  | 'SPECIALTY_CLINIC'
  | 'URGENT_CARE'
  | 'OTHER';

/**
 * General budget tiers.
 */
export type BudgetCategory =
  | 'BUDGET_FRIENDLY'
  | 'MODERATE'
  | 'FLEXIBLE'
  | 'UNKNOWN';

/**
 * Approximate financial estimate.
 */
export interface EstimatedCost {
  currency: string;
  minAmount?: number;
  maxAmount?: number;
  consultationFee?: number;
  description?: string;
}

/**
 * Google Maps integration metadata.
 */
export interface GoogleMapsInfo {
  placeId?: string;
  googleMapsUrl?: string;
  directionsUrl?: string;
}

/**
 * Medical suitability information.
 */
export interface MedicalSuitability {
  availableSpecialties: string[];
  matchedSpecialty?: string;
  hasEmergencyCare?: boolean | null;
  suitabilitySummary?: string;
}

/**
 * Complete healthcare facility representation.
 */
export interface HospitalFacility {
  id: string;
  name: string;
  type: FacilityType;
  address: string;
  city: string;
  state: string;
  postalCode: string;
  coordinates: Coordinates;
  phoneNumber?: string;
  website?: string;
  suitability: MedicalSuitability;
  budgetCategory: BudgetCategory;
  estimatedCost?: EstimatedCost;
  rating?: number;
  reviewCount?: number;
  mapsInfo: GoogleMapsInfo;
  isVerifiedPlaceData: boolean;
}

/**
 * Scored hospital recommendation.
 */
export interface HospitalRecommendationItem {
  facility: HospitalFacility;
  distance: DistanceInfo;
  recommendationScore: number;
  recommendationReasons: string[];
  matchedSpecialty?: string;
}

/**
 * Sorting options.
 */
export type HospitalSortPreference =
  | 'SUITABILITY'
  | 'DISTANCE'
  | 'RATING'
  | 'BUDGET';

/**
 * User location input.
 */
export interface SearchLocationInput {
  address?: string;
  city?: string;
  state?: string;
  postalCode?: string;
  coordinates?: Coordinates;
}

/**
 * User hospital search preferences.
 */
export interface HospitalSearchPreferences {
  location: SearchLocationInput;
  urgencyLevel?: UrgencyLevel;
  preferredSpecialty?: string;
  budgetPreference?: BudgetCategory;
  maxDistance?: DistanceInfo;
  requireEmergencyCare?: boolean;
  sortBy?: HospitalSortPreference;
}

/**
 * Hospital search lifecycle status.
 */
export type HospitalSearchStatus =
  | 'IDLE'
  | 'LOADING'
  | 'SUCCESS'
  | 'EMPTY'
  | 'ERROR';

/**
 * Hospital search error codes.
 */
export type HospitalSearchErrorCode =
  | 'LOCATION_NOT_FOUND'
  | 'LOCATION_PERMISSION_DENIED'
  | 'NO_FACILITIES_FOUND'
  | 'NETWORK_ERROR'
  | 'SERVICE_UNAVAILABLE'
  | 'INVALID_QUERY'
  | 'UNKNOWN_ERROR';

/**
 * Hospital search error.
 */
export interface HospitalSearchError {
  code: HospitalSearchErrorCode;
  message: string;
  details?: unknown;
}

/**
 * Complete hospital search result.
 */
export interface HospitalSearchResultList {
  status: HospitalSearchStatus;
  urgencyLevel?: UrgencyLevel;
  totalFound: number;
  recommendations: HospitalRecommendationItem[];
  error?: HospitalSearchError;
  executedPreferences?: HospitalSearchPreferences;
  timestamp: string;
}