import {
  AlertOctagon,
  Hospital,
  MapPin,
  Navigation,
  Search,
  Share2,
  X,
} from 'lucide-react';
import { useEffect, useState, type FormEvent } from 'react';
import type { BudgetPreference } from '../types/healthcare.ts';

interface NearbyCarePanelProps {
  open: boolean;
  defaultSpecialty?: string;
  urgency: 'EMERGENCY' | 'URGENT' | 'ROUTINE';
  medicalNeed?: string;
  onClose: () => void;
}

export function NearbyCarePanel({
  open,
  defaultSpecialty,
  urgency,
  onClose,
}: NearbyCarePanelProps) {
  const [locationMode, setLocationMode] = useState<'MANUAL' | 'GEOLOCATION'>('MANUAL');
  const [manualAddress, setManualAddress] = useState('');
  const [coords, setCoords] = useState<{ latitude: number; longitude: number } | null>(null);
  const [geoStatus, setGeoStatus] = useState<string | null>(null);
  const [showLocationHelp, setShowLocationHelp] = useState(false);
  const [budget, setBudget] = useState<BudgetPreference>('ANY');
  const [specialty, setSpecialty] = useState(
    defaultSpecialty || 'Orthopedics & Rehabilitation',
  );
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [facilitiesResult, setFacilitiesResult] = useState<any>(null);
  const [isSearching, setIsSearching] = useState(false);
  const [searchUnavailableNotice, setSearchUnavailableNotice] = useState(false);

  useEffect(() => {
    if (open) {
      setErrorMsg(null);
      setSearchUnavailableNotice(false);
      

      if (urgency === 'EMERGENCY') {
        setSpecialty('Emergency Department');
        setBudget('ANY');
      } else if (urgency === 'URGENT') {
        setSpecialty('General Hospital / Urgent Care');
        setBudget('ANY');
      } else if (defaultSpecialty) {
        setSpecialty(defaultSpecialty);
      }
    }
  }, [open, defaultSpecialty, urgency]);

  if (!open) return null;

  const isUrgentOrEmergency = urgency === 'EMERGENCY' || urgency === 'URGENT';

  

  const handleShareFacility = async (facility: any) => {
    const shareUrl =
      facility.mapsInfo?.googleMapsUrl ||
      facility.mapsInfo?.directionsUrl;

    if (!shareUrl) {
      return;
    }

    const shareData = {
      title: facility.name,
      text: `Healthcare facility: ${facility.name}\n${facility.address || ''}`,
      url: shareUrl,
    };

    try {
      if (navigator.share) {
        await navigator.share(shareData);
        return;
      }

      await navigator.clipboard.writeText(shareUrl);
      alert('Location link copied to clipboard.');
    } catch (error) {
      if ((error as DOMException).name !== 'AbortError') {
        try {
          await navigator.clipboard.writeText(shareUrl);
          alert('Location link copied to clipboard.');
        } catch {
          // Clipboard unavailable.
        }
      }
    }
  };



  const handleUseCurrentLocation = () => {
    setErrorMsg(null);
    setSearchUnavailableNotice(false);
    setLocationMode('GEOLOCATION');
    setShowLocationHelp(false);
    setCoords(null);

    if (!navigator.geolocation) {
      setGeoStatus(
        'Location is not supported by this browser. Please use manual location entry.',
      );
      setShowLocationHelp(true);
      return;
    }

    setGeoStatus('Requesting permission to access your current location...');

    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setCoords({
          latitude: pos.coords.latitude,
          longitude: pos.coords.longitude,
        });
        setGeoStatus('Current location captured successfully.');
        setShowLocationHelp(false);
      },
      (error) => {
        setCoords(null);
        setShowLocationHelp(true);

        if (error.code === 1) {
          setGeoStatus(
            'Location permission is blocked. Please allow location access in your browser settings.',
          );
        } else if (error.code === 2) {
          setGeoStatus(
            'Your device could not determine your location. Check that Location Services are enabled.',
          );
        } else if (error.code === 3) {
          setGeoStatus(
            'Location request timed out. Check your location settings and try again.',
          );
        } else {
          setGeoStatus(
            'Unable to access your location. Check your browser and device location settings.',
          );
        }
      },
      {
        enableHighAccuracy: false,
        timeout: 15000,
        maximumAge: 60000,
      },
    );
  };

    const handleSubmit = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setErrorMsg(null);
    setSearchUnavailableNotice(false);

    setFacilitiesResult(null);
    setIsSearching(true);

    if (locationMode === 'GEOLOCATION' && !coords) {
      setErrorMsg('Please allow current location access or switch to manual entry.');
      setIsSearching(false);
      return;
    }

    if (locationMode === 'MANUAL' && manualAddress.trim().length < 2) {
      setErrorMsg('Please enter your city, PIN code, locality, or street address.');
      setIsSearching(false);
      return;
    }

    setFacilitiesResult(null);
    setIsSearching(true);

    try {
      let latitude: number | undefined;
      let longitude: number | undefined;

      if (coords) {
        latitude = coords.latitude;
        longitude = coords.longitude;
      }

      const preferences = {
        location: coords
          ? {
              coordinates: {
                latitude,
                longitude,
              },
            }
          : {
              address: manualAddress.trim(),
              city: manualAddress.trim(),
            },
        urgencyLevel: urgency,
        preferredSpecialty:
          specialty === 'Physiotherapy & Rehabilitation'
            ? 'Physiotherapy'
            : specialty === 'Orthopedics & Rehabilitation'
              ? 'Orthopedics'
              : specialty,
        budgetPreference:
          budget === 'LOW_COST'
            ? 'BUDGET_FRIENDLY'
            : budget === 'MODERATE'
              ? 'MODERATE'
              : 'FLEXIBLE',
        requireEmergencyCare: urgency === 'EMERGENCY',
        sortBy: 'SUITABILITY',
        maxDistance: {
          value: 30,
          unit: 'km',
        },
      };

      console.log('[NearbyCarePanel] Calling backend:', preferences);

      const response = await fetch('/api/hospitals/search', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(preferences),
      });

      const responseText = await response.text();

      console.log('[NearbyCarePanel] Response status:', response.status);
      console.log('[NearbyCarePanel] Response content-type:', response.headers.get('content-type'));
      console.log('[NearbyCarePanel] Raw response:', responseText.slice(0, 500));

      const searchResult = JSON.parse(responseText);

      console.log('[NearbyCarePanel] Search result:', searchResult);

      if (!response.ok || searchResult.status === 'ERROR') {
        throw new Error(
          searchResult?.error?.message ||
            searchResult?.message ||
            'Healthcare facility search failed.',
        );
      }

      setFacilitiesResult(searchResult);

      setSearchUnavailableNotice(false);

      // Store the result temporarily on the component for the next UI step.
      console.log(
        `[NearbyCarePanel] Found ${searchResult.totalFound ?? 0} healthcare facilities.`,
      );
    } catch (error) {
      console.error('[NearbyCarePanel] Search failed:', error);

      setErrorMsg(
        error instanceof Error
          ? error.message
          : 'Unable to search nearby healthcare facilities.',
      );
    } finally {
      setIsSearching(false);
    }
  };

  return (
    <section
      aria-label="Find nearby hospitals and clinics"
      className="mx-auto mb-4 w-full max-w-4xl rounded-2xl border border-blue-200 bg-white p-5 sm:p-6 shadow-sm"
    >
      <div className="flex items-start justify-between gap-4 border-b border-slate-200 pb-4">
        <div>
          <h2 className="flex items-center gap-2 text-xl font-bold text-slate-900">
            <Hospital className="h-6 w-6 text-blue-700" aria-hidden="true" />
            <span>Find Nearby Hospitals &amp; Clinics</span>
          </h2>
          <p className="mt-1 text-sm text-slate-600">
            Prepare your location and care preferences for nearby medical care
          </p>
        </div>
        <button
          type="button"
          onClick={onClose}
          aria-label="Close nearby care finder"
          className="inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border border-slate-200 text-slate-600 hover:bg-slate-100 hover:text-slate-900"
        >
          <X className="h-5 w-5" aria-hidden="true" />
        </button>
      </div>

      {isUrgentOrEmergency && (
        <div
          role="alert"
          className="mt-4 flex items-start gap-3 rounded-xl border border-red-300 bg-red-50 p-4 text-red-950"
        >
          <AlertOctagon className="mt-0.5 h-5 w-5 shrink-0 text-red-700" aria-hidden="true" />
          <p className="text-sm font-semibold leading-relaxed">
            Medical urgency takes priority over cost or distance. If this is an emergency, call your
            local emergency number or go straight to the nearest hospital emergency department.
          </p>
        </div>
      )}

      

      <form onSubmit={handleSubmit} className="mt-5 space-y-5">
        {/* Step 1: Location Sharing */}
        <div>
          <p className="text-base font-bold text-slate-900">1. Choose how to share your location</p>
          <div className="mt-2.5 flex flex-wrap gap-3">
            <button
              type="button"
              onClick={handleUseCurrentLocation}
              className={`inline-flex min-h-[46px] items-center gap-2 rounded-xl border px-4 py-2.5 text-base font-semibold transition-colors whitespace-nowrap ${
                locationMode === 'GEOLOCATION'
                  ? 'border-blue-700 bg-blue-700 text-white'
                  : 'border-slate-300 bg-slate-50 text-slate-800 hover:border-blue-400 hover:bg-blue-50'
              }`}
            >
              <Navigation className="h-4 w-4" aria-hidden="true" />
              <span>Use my current location</span>
            </button>

            <button
              type="button"
              onClick={() => {
                setLocationMode('MANUAL');
                setErrorMsg(null);
                setShowLocationHelp(false);
                setGeoStatus(null);
                setSearchUnavailableNotice(false);
              }}
              className={`inline-flex min-h-[46px] items-center gap-2 rounded-xl border px-4 py-2.5 text-base font-semibold transition-colors whitespace-nowrap ${
                locationMode === 'MANUAL'
                  ? 'border-blue-700 bg-blue-700 text-white'
                  : 'border-slate-300 bg-slate-50 text-slate-800 hover:border-blue-400 hover:bg-blue-50'
              }`}
            >
              <MapPin className="h-4 w-4" aria-hidden="true" />
              <span>Enter location manually</span>
            </button>
          </div>

          {locationMode === 'GEOLOCATION' && geoStatus && (
            <p className="mt-2.5 text-sm font-medium text-blue-800">{geoStatus}</p>
          )}

          {locationMode === 'GEOLOCATION' && showLocationHelp && (
            <div className="mt-3 rounded-xl border border-amber-300 bg-amber-50 p-4">
              <p className="font-semibold text-amber-950">
                How to enable location access
              </p>

              <p className="mt-2 text-sm leading-relaxed text-amber-900">
                {geoStatus}
              </p>

              <div className="mt-3 space-y-2 text-sm text-slate-800">
                <p>
                  <strong>Chrome browser:</strong> Click the site settings icon beside
                  the website address, open Site settings, find Location, and select Allow.
                </p>

                <p>
                  <strong>Windows:</strong> Open Settings → Privacy &amp; security →
                  Location, then enable Location services.
                </p>

                <p>
                  <strong>Android:</strong> Enable your phone's Location setting and
                  allow location permission for Chrome.
                </p>
              </div>

              <button
                type="button"
                onClick={handleUseCurrentLocation}
                className="mt-4 inline-flex min-h-[42px] items-center gap-2 rounded-lg bg-blue-700 px-4 py-2 text-sm font-semibold text-white hover:bg-blue-800"
              >
                <Navigation className="h-4 w-4" aria-hidden="true" />
                Try Again
              </button>
            </div>
          )}

          {locationMode === 'MANUAL' && (
            <div className="mt-3">
              <label
                htmlFor="manual-location-input"
                className="block text-sm font-semibold text-slate-700"
              >
                City, PIN / Postal Code, Locality, or Street Address
              </label>
              <input
                id="manual-location-input"
                type="text"
                value={manualAddress}
                onChange={(e) => {
                  setManualAddress(e.target.value);
                  setSearchUnavailableNotice(false);
                }}
                placeholder="e.g., Indiranagar, Bengaluru or 560038"
                className="mt-1.5 h-12 w-full rounded-xl border border-slate-300 bg-slate-50 px-4 text-base text-slate-900 placeholder:text-slate-500 focus:border-blue-600 focus:bg-white focus:outline-none focus:ring-2 focus:ring-blue-600/20"
              />
            </div>
          )}
        </div>

        {/* Step 2: Budget & Care Type */}
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div>
            <p className="text-base font-bold text-slate-900">2. Care budget preference</p>
            <div className="mt-2 flex flex-wrap gap-2">
              {(
                [
                  { id: 'LOW_COST', label: 'Low cost' },
                  { id: 'MODERATE', label: 'Moderate' },
                  { id: 'ANY', label: 'Any suitable option' },
                ] as const
              ).map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => {
                    setBudget(opt.id);
                    setSearchUnavailableNotice(false);
                  }}
                  className={`min-h-[44px] rounded-xl border px-3.5 py-2 text-sm font-semibold transition-colors whitespace-nowrap ${
                    budget === opt.id
                      ? 'border-blue-700 bg-blue-50 text-blue-900'
                      : 'border-slate-300 bg-white text-slate-700 hover:bg-slate-50'
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>
            {isUrgentOrEmergency && (
              <p className="mt-2 text-xs font-medium text-red-800">
                Urgent and emergency care take priority over budget preferences.
              </p>
            )}
          </div>

          <div>
            <label htmlFor="care-specialty-select" className="block text-base font-bold text-slate-900">
              3. Specialty / Care Type
            </label>
            <select
              id="care-specialty-select"
              value={specialty}
              onChange={(e) => {
                setSpecialty(e.target.value);
                setSearchUnavailableNotice(false);
              }}
              className="mt-2 h-11 w-full rounded-xl border border-slate-300 bg-slate-50 px-3 text-base text-slate-900 focus:border-blue-600 focus:bg-white focus:outline-none"
            >
              <option value="Orthopedics & Rehabilitation">Orthopedics &amp; Rehabilitation</option>
              <option value="Physiotherapy & Rehabilitation">Physiotherapy &amp; Rehabilitation</option>
              <option value="General Hospital / Urgent Care">General Hospital / Urgent Care</option>
              <option value="Emergency Department">Emergency Department</option>
            </select>
          </div>
        </div>

        {errorMsg && (
          <div
            role="alert"
            className="rounded-xl border border-red-200 bg-red-50 p-3.5 text-sm font-medium text-red-900"
          >
            {errorMsg}
          </div>
        )}

        {searchUnavailableNotice && (
          <div
            role="status"
            className="rounded-xl border border-slate-200 bg-slate-50 p-4 text-sm leading-relaxed text-slate-800"
          >
            Real healthcare search is temporarily unavailable, so no search was run for{' '}
            <span className="font-semibold">{specialty}</span>
            {isUrgentOrEmergency
              ? ' (emergency/urgent care prioritized over budget).'
              : '.'}{' '}
            If you need immediate medical attention, call your local emergency number or go to the
            nearest emergency department.
          </div>
        )}

        <div className="flex items-center gap-3">
          <button
            type="submit"
            className="inline-flex min-h-[48px] items-center gap-2 rounded-xl bg-blue-700 px-6 py-2.5 text-base font-semibold text-white transition-colors hover:bg-blue-800 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-600"
          >
            <Search className="h-5 w-5" aria-hidden="true" />
            <span>Search Nearby Care</span>
          </button>
        </div>
            </form>

      {isSearching && (
        <div className="mt-5 rounded-xl border border-blue-200 bg-blue-50 p-4 text-sm font-medium text-blue-900">
          Searching nearby healthcare facilities...
        </div>
      )}

      {facilitiesResult?.status === 'SUCCESS' &&
        Array.isArray(facilitiesResult.recommendations) &&
        facilitiesResult.recommendations.length > 0 && (
          <div className="mt-5 space-y-3">
            <div className="flex items-center justify-between gap-3">
              <h3 className="text-lg font-bold text-slate-900">
                Nearby Healthcare Facilities
              </h3>

              <span className="rounded-full bg-blue-50 px-3 py-1 text-sm font-semibold text-blue-800">
                {facilitiesResult.totalFound} found
              </span>
            </div>

            <div className="space-y-3">
              {facilitiesResult.recommendations.map((recommendation: any) => {
                const facility = recommendation.facility;
                console.log(
                  '[NearbyCarePanel] Phone number:',
                  facility.phoneNumber
                );

                console.log(
                  '[NearbyCarePanel] Full facility:',
                  facility
                );

                return (
                  <div
                    key={facility.id}
                    className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm"
                  >
                    <div className="flex items-start justify-between gap-3">
                      <div>
                        <h4 className="text-base font-bold text-slate-900">
                          {facility.name}
                        </h4>

                        <p className="mt-1 text-sm text-slate-600">
                          {facility.type?.replace(/_/g, ' ')}
                        </p>
                      </div>

                      {recommendation.distance?.value !== undefined && (
                        <span className="shrink-0 rounded-full bg-slate-100 px-3 py-1 text-sm font-semibold text-slate-700">
                          {recommendation.distance.value}{' '}
                          {recommendation.distance.unit}
                        </span>
                      )}
                    </div>

                    <p className="mt-3 text-sm leading-relaxed text-slate-700">
                      {facility.address || 'Address not available from OpenStreetMap'}
                    </p>

                    {facility.suitability?.matchedSpecialty && (
                      <p className="mt-2 text-sm font-medium text-blue-800">
                        Matched specialty: {facility.suitability.matchedSpecialty}
                      </p>
                    )}

                    {Array.isArray(recommendation.recommendationReasons) &&
                      recommendation.recommendationReasons.length > 0 && (
                        <ul className="mt-3 space-y-1">
                          {recommendation.recommendationReasons.map(
                            (reason: string, index: number) => (
                              <li
                                key={`${facility.id}-reason-${index}`}
                                className="text-sm text-slate-600"
                              >
                                • {reason}
                              </li>
                            ),
                          )}
                        </ul>
                      )}

                    <div className="mt-4 flex flex-wrap gap-2">
                      {facility.phoneNumber && (
                         <a
                            href={`tel:${facility.phoneNumber}`}
                            className="inline-flex min-h-[42px] items-center gap-2 rounded-lg bg-green-700 px-4 py-2 text-sm font-semibold text-white hover:bg-green-800"
                          >
                            📞 Call {facility.phoneNumber}
                          </a>
                        )}
                      {facility.mapsInfo?.googleMapsUrl && (
                        <a
                          href={facility.mapsInfo.googleMapsUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex min-h-[42px] items-center gap-2 rounded-lg bg-blue-700 px-4 py-2 text-sm font-semibold text-white hover:bg-blue-800"
                        >
                          <MapPin className="h-4 w-4" aria-hidden="true" />
                          View on Google Maps
                        </a>
                      )}

                      {facility.coordinates && (
                        <a
                          href={`https://www.google.com/maps/dir/?api=1&destination=${facility.coordinates.latitude},${facility.coordinates.longitude}${
                            locationMode === 'GEOLOCATION' && coords
                              ? `&origin=${coords.latitude},${coords.longitude}`
                              : locationMode === 'MANUAL' && manualAddress.trim()
                                ? `&origin=${encodeURIComponent(manualAddress.trim())}`
                                : ''
                          }`}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex min-h-[42px] items-center gap-2 rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-50"
                        >
                          <Navigation className="h-4 w-4" aria-hidden="true" />
                          Get Directions
                        </a>
                      )}

                      {(facility.mapsInfo?.googleMapsUrl || facility.mapsInfo?.directionsUrl) && (
                        <button
                          type="button"
                          onClick={() => handleShareFacility(facility)}
                          className="inline-flex min-h-[42px] items-center gap-2 rounded-lg border border-blue-200 bg-blue-50 px-4 py-2 text-sm font-semibold text-blue-800 hover:bg-blue-100"
                        >
                          <Share2 className="h-4 w-4" aria-hidden="true" />
                          Share Location
                        </button>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        )}

      {facilitiesResult &&
        (!Array.isArray(facilitiesResult.recommendations) ||
          facilitiesResult.recommendations.length === 0) && (
          <div className="mt-5 rounded-xl border border-amber-200 bg-amber-50 p-4 text-sm leading-relaxed text-amber-950">
            <p className="font-semibold">
              No suitable healthcare facilities were found nearby.
            </p>

            <p className="mt-1.5">
              We could not find a suitable{' '}
              <span className="font-semibold">{specialty}</span>{' '}
              facility within the selected search area.
            </p>

            {(budget === 'MODERATE' || budget === 'LOW_COST') && (
              <p className="mt-2">
                No facilities with verified{' '}
                <span className="font-semibold">
                  {budget === 'LOW_COST' ? 'low-cost' : 'moderate-cost'}
                </span>{' '}
                information were found.
              </p>
            )}

            <p className="mt-2">
              You can try another location or choose a different care type.
            </p>

            {isUrgentOrEmergency && (
              <p className="mt-2 font-medium text-red-900">
                If this is an emergency or urgent medical situation, please go to the
                nearest emergency department or seek immediate medical help.
              </p>
            )}
          </div>
        )}
    </section>
  );
}