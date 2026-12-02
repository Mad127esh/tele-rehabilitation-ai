import React, { useState } from 'react';

import type {
  BudgetCategory,
  HospitalSearchPreferences,
  HospitalSearchResultList,
  SearchLocationInput,
  UrgencyLevel,
} from '../types/hospital';

import {
  searchNearbyHospitals,
} from '../services/hospitalService';



export interface HospitalFinderProps {
  open: boolean;
  onClose: () => void;
  urgencyLevel?: UrgencyLevel;
  preferredSpecialty?: string;
  professionalEvaluationRecommended?: boolean;
}

const HospitalFinder: React.FC<HospitalFinderProps> = ({
  open,
  onClose,
  urgencyLevel,
  preferredSpecialty,
  professionalEvaluationRecommended = true,
}) => {
  const [location, setLocation] = useState<SearchLocationInput>({});
  const [budgetPreference, setBudgetPreference] =
    useState<BudgetCategory>('FLEXIBLE');

  const [maxDistance, setMaxDistance] = useState<number>(30);
  const [sortBy, setSortBy] =
    useState<HospitalSearchPreferences['sortBy']>('SUITABILITY');

  const [isLocating, setIsLocating] = useState(false);
  const [isSearching, setIsSearching] = useState(false);

  const [result, setResult] =
    useState<HospitalSearchResultList | null>(null);

  const [error, setError] = useState<string>('');

  if (!open) {
    return null;
  }

  const hasLocation =
    Boolean(location.address?.trim()) ||
    Boolean(location.city?.trim()) ||
    Boolean(location.postalCode?.trim()) ||
    Boolean(location.coordinates);

  const useCurrentLocation = () => {
    if (!navigator.geolocation) {
      setError('Location services are not available in this browser.');
      return;
    }

    setError('');
    setIsLocating(true);

    navigator.geolocation.getCurrentPosition(
      (position) => {
        setLocation({
          coordinates: {
            latitude: position.coords.latitude,
            longitude: position.coords.longitude,
          },
        });

        setIsLocating(false);
      },
      () => {
        setIsLocating(false);
        setError(
          'Location permission was not granted. You can enter your area, city, or PIN code manually.'
        );
      },
      {
        enableHighAccuracy: true,
        timeout: 10000,
        maximumAge: 300000,
      }
    );
  };

  const handleSearch = async () => {
    setError('');

    if (!hasLocation) {
      setError('Please enter a location or use your current location.');
      return;
    }

    setIsSearching(true);
    setResult(null);

    const preferences: HospitalSearchPreferences = {
      location,
      urgencyLevel,
      preferredSpecialty,
      budgetPreference,
      maxDistance: {
        value: maxDistance,
        unit: 'km',
      },
      requireEmergencyCare: urgencyLevel === 'EMERGENCY',
      sortBy,
    };

    console.log('[HospitalFinder] Calling backend:', preferences);

    const response = await fetch('/api/hospitals/search', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(preferences),
    });

    const searchResult = await response.json();

    console.log('[HospitalFinder] Search result:', searchResult);

    setResult(searchResult);
    setIsSearching(false);
  };

  const resetSearch = () => {
    setResult(null);
    setError('');
  };

  return (
    <div className="fixed inset-0 z-50 overflow-y-auto bg-black/60 p-4">
      <div className="mx-auto my-8 w-full max-w-4xl rounded-2xl border border-slate-700 bg-slate-950 text-white shadow-2xl">
        <div className="flex items-start justify-between border-b border-slate-800 p-6">
          <div>
            <h2 className="text-xl font-semibold">
              Find a Hospital or Clinic
            </h2>

            <p className="mt-1 text-sm text-slate-400">
              Find healthcare facilities using your location, medical
              suitability, distance, and budget preference.
            </p>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="rounded-lg px-3 py-2 text-slate-400 hover:bg-slate-800 hover:text-white"
            aria-label="Close hospital finder"
          >
            ✕
          </button>
        </div>

        <div className="space-y-6 p-6">
          {professionalEvaluationRecommended && (
            <div className="rounded-xl border border-amber-700/50 bg-amber-950/30 p-4">
              <p className="text-sm font-medium text-amber-200">
                Professional medical evaluation is recommended based on the
                health information provided.
              </p>

              {urgencyLevel && (
                <p className="mt-1 text-xs text-amber-300/80">
                  Urgency level: {urgencyLevel.replaceAll('_', ' ')}
                </p>
              )}
            </div>
          )}

          {urgencyLevel === 'EMERGENCY' && (
            <div className="rounded-xl border border-red-700/50 bg-red-950/40 p-4">
              <p className="text-sm font-semibold text-red-200">
                Emergency care takes priority over budget or distance
                preferences.
              </p>

              <p className="mt-1 text-xs text-red-300/80">
                If there is an immediate danger or severe worsening, seek
                emergency medical help without delaying care to compare
                facilities.
              </p>
            </div>
          )}

          {!result && (
            <>
              <section>
                <h3 className="text-sm font-semibold text-slate-200">
                  1. Location
                </h3>

                <p className="mt-1 text-xs text-slate-400">
                  Enter your area, city, address, or PIN code.
                </p>

                <div className="mt-3 grid gap-3 sm:grid-cols-2">
                  <input
                    type="text"
                    value={location.address ?? ''}
                    onChange={(event) =>
                      setLocation((previous) => ({
                        ...previous,
                        address: event.target.value,
                      }))
                    }
                    placeholder="Area or address"
                    className="rounded-lg border border-slate-700 bg-slate-900 px-3 py-2 text-sm outline-none placeholder:text-slate-500 focus:border-blue-500"
                  />

                  <input
                    type="text"
                    value={location.city ?? ''}
                    onChange={(event) =>
                      setLocation((previous) => ({
                        ...previous,
                        city: event.target.value,
                      }))
                    }
                    placeholder="City"
                    className="rounded-lg border border-slate-700 bg-slate-900 px-3 py-2 text-sm outline-none placeholder:text-slate-500 focus:border-blue-500"
                  />

                  <input
                    type="text"
                    value={location.state ?? ''}
                    onChange={(event) =>
                      setLocation((previous) => ({
                        ...previous,
                        state: event.target.value,
                      }))
                    }
                    placeholder="State"
                    className="rounded-lg border border-slate-700 bg-slate-900 px-3 py-2 text-sm outline-none placeholder:text-slate-500 focus:border-blue-500"
                  />

                  <input
                    type="text"
                    value={location.postalCode ?? ''}
                    onChange={(event) =>
                      setLocation((previous) => ({
                        ...previous,
                        postalCode: event.target.value,
                      }))
                    }
                    placeholder="PIN code"
                    className="rounded-lg border border-slate-700 bg-slate-900 px-3 py-2 text-sm outline-none placeholder:text-slate-500 focus:border-blue-500"
                  />
                </div>

                <button
                  type="button"
                  onClick={useCurrentLocation}
                  disabled={isLocating}
                  className="mt-3 rounded-lg border border-blue-600/60 bg-blue-950/40 px-4 py-2 text-sm font-medium text-blue-200 hover:bg-blue-900/50 disabled:cursor-not-allowed disabled:opacity-50"
                >
                  {isLocating
                    ? 'Getting your location...'
                    : 'Use my current location'}
                </button>
              </section>

              <section>
                <h3 className="text-sm font-semibold text-slate-200">
                  2. Budget preference
                </h3>

                <div className="mt-3 grid gap-3 sm:grid-cols-3">
                  {(
                    [
                      ['BUDGET_FRIENDLY', 'Budget-friendly'],
                      ['MODERATE', 'Moderate'],
                      ['FLEXIBLE', 'Flexible'],
                    ] as const
                  ).map(([value, label]) => (
                    <button
                      key={value}
                      type="button"
                      onClick={() => setBudgetPreference(value)}
                      className={`rounded-xl border px-4 py-3 text-left text-sm transition ${
                        budgetPreference === value
                          ? 'border-blue-500 bg-blue-950/50 text-blue-100'
                          : 'border-slate-700 bg-slate-900 text-slate-300 hover:border-slate-600'
                      }`}
                    >
                      <div className="font-medium">{label}</div>

                      <div className="mt-1 text-xs text-slate-500">
                        {value === 'BUDGET_FRIENDLY'
                          ? 'Prefer facilities confirmed in the lower-cost tier.'
                          : value === 'MODERATE'
                            ? 'Prefer moderate or lower-cost facilities.'
                            : 'Do not restrict the search by budget tier.'}
                      </div>
                    </button>
                  ))}
                </div>
              </section>

              <section>
                <h3 className="text-sm font-semibold text-slate-200">
                  3. Search preferences
                </h3>

                <div className="mt-3 grid gap-4 sm:grid-cols-2">
                  <label className="text-sm text-slate-300">
                    Maximum distance
                    <select
                      value={maxDistance}
                      onChange={(event) =>
                        setMaxDistance(Number(event.target.value))
                      }
                      className="mt-2 w-full rounded-lg border border-slate-700 bg-slate-900 px-3 py-2 text-sm text-white outline-none focus:border-blue-500"
                    >
                      <option value={5}>5 km</option>
                      <option value={10}>10 km</option>
                      <option value={20}>20 km</option>
                      <option value={30}>30 km</option>
                      <option value={50}>50 km</option>
                    </select>
                  </label>

                  <label className="text-sm text-slate-300">
                    Sort results by
                    <select
                      value={sortBy}
                      onChange={(event) =>
                        setSortBy(
                          event.target.value as HospitalSearchPreferences['sortBy']
                        )
                      }
                      className="mt-2 w-full rounded-lg border border-slate-700 bg-slate-900 px-3 py-2 text-sm text-white outline-none focus:border-blue-500"
                    >
                      <option value="SUITABILITY">Suitability</option>
                      <option value="DISTANCE">Distance</option>
                      <option value="RATING">Rating</option>
                      <option value="BUDGET">Budget</option>
                    </select>
                  </label>
                </div>
              </section>

              {preferredSpecialty && (
                <div className="rounded-lg border border-slate-800 bg-slate-900/70 p-3 text-sm">
                  <span className="text-slate-400">
                    Preferred specialty:
                  </span>{' '}
                  <span className="font-medium text-slate-200">
                    {preferredSpecialty}
                  </span>
                </div>
              )}

              {error && (
                <div className="rounded-lg border border-red-700/50 bg-red-950/30 p-3 text-sm text-red-200">
                  {error}
                </div>
              )}

              <button
                type="button"
                onClick={handleSearch}
                disabled={isSearching || !hasLocation}
                className="w-full rounded-xl bg-blue-600 px-4 py-3 text-sm font-semibold text-white hover:bg-blue-500 disabled:cursor-not-allowed disabled:opacity-50"
              >
                {isSearching
                  ? 'Searching real healthcare facilities...'
                  : 'Find nearby hospitals and clinics'}
              </button>
            </>
          )}

          {result && (
            <section>
              <div className="mb-4 flex items-center justify-between gap-3">
                <div>
                  <h3 className="text-lg font-semibold">
                    Healthcare facilities
                  </h3>

                  <p className="text-xs text-slate-400">
                    {result.totalFound} suitable result
                    {result.totalFound === 1 ? '' : 's'} found
                  </p>
                </div>

                <button
                  type="button"
                  onClick={resetSearch}
                  className="rounded-lg border border-slate-700 px-3 py-2 text-xs font-medium text-slate-300 hover:bg-slate-800"
                >
                  New search
                </button>
              </div>

              {result.status === 'ERROR' && result.error && (
                <div className="rounded-xl border border-red-700/50 bg-red-950/30 p-4 text-sm text-red-200">
                  {result.error.message}
                </div>
              )}

              {result.status === 'EMPTY' && (
                <div className="rounded-xl border border-slate-700 bg-slate-900 p-5 text-center">
                  <p className="font-medium text-slate-200">
                    No suitable facilities were found.
                  </p>

                  <p className="mt-1 text-sm text-slate-400">
                    Try increasing the search distance or changing the budget
                    preference.
                  </p>
                </div>
              )}

              {result.status === 'SUCCESS' && (
                <div className="space-y-4">
                  {result.recommendations.map((item) => {
                    const facility = item.facility;

                    return (
                      <article
                        key={facility.id}
                        className="rounded-xl border border-slate-700 bg-slate-900 p-5"
                      >
                        <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
                          <div className="min-w-0">
                            <h4 className="text-base font-semibold text-white">
                              {facility.name}
                            </h4>

                            <p className="mt-1 text-sm text-slate-400">
                              {facility.address}
                            </p>

                            <div className="mt-3 flex flex-wrap gap-2">
                              <span className="rounded-full bg-slate-800 px-2.5 py-1 text-xs text-slate-300">
                                {facility.type.replaceAll('_', ' ')}
                              </span>

                              <span className="rounded-full bg-slate-800 px-2.5 py-1 text-xs text-slate-300">
                                {item.distance.value.toFixed(1)}{' '}
                                {item.distance.unit}
                              </span>

                              {facility.budgetCategory !== 'UNKNOWN' && (
                                <span className="rounded-full bg-slate-800 px-2.5 py-1 text-xs text-slate-300">
                                  {facility.budgetCategory.replaceAll('_', ' ')}
                                </span>
                              )}
                            </div>
                          </div>

                          <div className="text-left sm:text-right">
                            {typeof facility.rating === 'number' && (
                              <div className="text-sm font-medium text-slate-200">
                                ★ {facility.rating.toFixed(1)}
                              </div>
                            )}

                            {typeof facility.reviewCount === 'number' && (
                              <div className="mt-1 text-xs text-slate-500">
                                {facility.reviewCount.toLocaleString()} reviews
                              </div>
                            )}
                          </div>
                        </div>

                        {facility.suitability.matchedSpecialty && (
                          <div className="mt-4 text-sm">
                            <span className="text-slate-500">
                              Matched specialty:
                            </span>{' '}
                            <span className="text-slate-200">
                              {facility.suitability.matchedSpecialty}
                            </span>
                          </div>
                        )}

                        {item.recommendationReasons.length > 0 && (
                          <div className="mt-4">
                            <p className="text-xs font-medium uppercase tracking-wide text-slate-500">
                              Why this facility is recommended
                            </p>

                            <ul className="mt-2 space-y-1">
                              {item.recommendationReasons.map(
                                (reason, index) => (
                                  <li
                                    key={`${facility.id}-reason-${index}`}
                                    className="text-sm text-slate-300"
                                  >
                                    • {reason}
                                  </li>
                                )
                              )}
                            </ul>
                          </div>
                        )}

                        <div className="mt-5 flex flex-wrap gap-2">

                          {facility.phoneNumber && (
                            <a
                              href={`tel:${facility.phoneNumber}`}
                              className="rounded-lg bg-green-600 px-4 py-2 text-xs font-semibold text-white hover:bg-green-500"
                            >
                              📞 Call {facility.phoneNumber}
                            </a>
                          )}
                          {facility.mapsInfo.googleMapsUrl && (
                            <a
                              href={facility.mapsInfo.googleMapsUrl}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="rounded-lg bg-blue-600 px-4 py-2 text-xs font-semibold text-white hover:bg-blue-500"
                            >
                              Open in Google Maps
                            </a>
                          )}

                          {facility.mapsInfo.directionsUrl && (
                            <a
                              href={facility.mapsInfo.directionsUrl}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="rounded-lg border border-slate-700 px-4 py-2 text-xs font-semibold text-slate-300 hover:bg-slate-800"
                            >
                              Get directions
                            </a>
                          )}
                        </div>
                      </article>
                    );
                  })}
                </div>
              )}
            </section>
          )}
        </div>
      </div>
    </div>
  );
};

export default HospitalFinder;