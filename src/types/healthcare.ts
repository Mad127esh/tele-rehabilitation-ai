export type BudgetPreference = 'LOW_COST' | 'MODERATE' | 'ANY';

export type LocationMode = 'GEOLOCATION' | 'MANUAL';

export interface LocationQuery {
  mode: LocationMode;
  latitude?: number;
  longitude?: number;
  manualAddress?: string;
}

export interface ResolvedLocation {
  displayName: string;
  latitude: number;
  longitude: number;
  source: 'browser_geolocation' | 'nominatim_geocoder';
}

export interface HealthcareFacility {
  id: string;
  name: string;
  category: string;
  address: string;
  distanceKm?: number;
  phone?: string;
  website?: string;
  openingHours?: string;
  osmUrl?: string;
  source: 'openstreetmap_overpass' | 'openstreetmap_nominatim';
}

export interface HealthcareSearchRequest {
  location: LocationQuery;
  budget: BudgetPreference;
  specialty?: string;
  medicalNeed?: string;
  urgency: 'EMERGENCY' | 'URGENT' | 'ROUTINE';
}

export interface HealthcareSearchResult {
  resolvedLocation: ResolvedLocation;
  facilities: HealthcareFacility[];
  urgencyOverrideApplied: boolean;
  advisoryNote: string;
}
