import React, { useState, useEffect, useMemo, useRef } from 'react';
import { db, auth } from '../utils/firebase';
import { collection, onSnapshot, query, orderBy } from 'firebase/firestore';
import { onAuthStateChanged } from 'firebase/auth';
import { useNavigate } from 'react-router-dom';
import { Loader2, X, ChevronRight, ArrowLeft, RefreshCw, Search, LocateFixed, MapPin } from 'lucide-react';

import promoBannerImg from '../assets/alx-100-banner.png';
import locationData from '../utils/location.json';
import Header, { SEGMENTS } from '../components/Header';
import AdCard from '../components/AdCard';
import BottomNav from '../components/BottomNav';
import ReportModal from '../components/ReportModal';

const RECENT_LOCATIONS_KEY = 'alx_recent_locations';
const SESSION_LOCATION_KEY = 'alx_session_active_location';

const cleanPlaceName = (str = '') =>
  String(str)
    .replace(/\b(mandal|taluk|tehsil|district|division|municipality|urban|rural|ward|zone)\b/gi, '')
    .replace(/\s+/g, ' ')
    .trim();

const formatAreaAndCity = (area = '', city = '', fallbackState = '') => {
  const cleanArea = cleanPlaceName(area);
  const cleanCity = cleanPlaceName(city);
  const cleanState = cleanPlaceName(fallbackState);

  if (cleanArea && cleanCity && cleanArea.toLowerCase() !== cleanCity.toLowerCase()) {
    return `${cleanArea}, ${cleanCity}`;
  }
  if (cleanArea) return cleanArea;
  if (cleanCity) return cleanCity;
  return cleanState;
};

const normalizeLocationObject = (raw) => {
  if (!raw || typeof raw !== 'object') return null;
  const state = (raw.state || '').trim();
  const city = cleanPlaceName(raw.city || '');
  const area = cleanPlaceName(raw.area || '');
  const label = formatAreaAndCity(area, city, state) || cleanPlaceName(raw.label || '');
  if (!label && !city && !area && !state) return null;

  return {
    state,
    city,
    area,
    label,
    isManual: Boolean(raw.isManual),
    gpsLabel: cleanPlaceName(raw.gpsLabel || '') || label,
  };
};

const getSavedSessionLocation = () => {
  try {
    const raw = sessionStorage.getItem(SESSION_LOCATION_KEY);
    if (!raw) return null;
    return normalizeLocationObject(JSON.parse(raw));
  } catch (err) {
    console.warn('Error reading session location:', err);
    return null;
  }
};

const saveSessionLocation = (locObj) => {
  const normalized = normalizeLocationObject(locObj);
  if (!normalized) return;
  try {
    sessionStorage.setItem(SESSION_LOCATION_KEY, JSON.stringify(normalized));
  } catch (err) {
    console.warn('Error saving session location:', err);
  }
};

const clearSessionLocation = () => {
  try {
    sessionStorage.removeItem(SESSION_LOCATION_KEY);
  } catch (err) {
    console.warn('Error clearing session location:', err);
  }
};

const fetchWithTimeout = async (url, options = {}, timeoutMs = 4500) => {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const res = await fetch(url, { ...options, signal: controller.signal });
    return res.ok ? res.json() : null;
  } catch {
    return null;
  } finally {
    clearTimeout(timer);
  }
};

const Home = () => {
  const navigate = useNavigate();
  const [ads, setAds] = useState([]);
  const [filteredAds, setFilteredAds] = useState([]);
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedSegment, setSelectedSegment] = useState('');
  const [favorites, setFavorites] = useState([]);
  const [loading, setLoading] = useState(true);

  const initialSessionLoc = useMemo(() => {
    const saved = getSavedSessionLocation();
    return saved && saved.isManual ? saved : null;
  }, []);
  const hasLockedLocationRef = useRef(Boolean(initialSessionLoc));

  const [currentLocation, setCurrentLocation] = useState(
    initialSessionLoc || {
      state: '',
      city: '',
      area: '',
      label: '',
      isManual: false,
      gpsLabel: '',
    }
  );
  const [detectedGpsLabel, setDetectedGpsLabel] = useState(
    initialSessionLoc?.gpsLabel || initialSessionLoc?.label || ''
  );
  const [detectingCurrent, setDetectingCurrent] = useState(false);
  const [locationLoading, setLocationLoading] = useState(!initialSessionLoc);
  const [locationStatusMsg, setLocationStatusMsg] = useState('');

  const [recentLocations, setRecentLocations] = useState([]);
  const [locationSearchQuery, setLocationSearchQuery] = useState('');

  const [isModalOpen, setIsModalOpen] = useState(false);
  const [modalStep, setModalStep] = useState('state');
  const [tempState, setTempState] = useState('');
  const [user, setUser] = useState(null);

  const [reportModalOpen, setReportModalOpen] = useState(false);
  const [selectedAdForReport, setSelectedAdForReport] = useState(null);
  const [reportedAdIds, setReportedAdIds] = useState([]);

  const sortedStates = useMemo(
    () => Object.keys(locationData || {}).sort((a, b) => a.localeCompare(b)),
    []
  );

  const handleBannerAction = () => {
    navigate('/post-ad');
  };

  useEffect(() => {
    try {
      const saved = JSON.parse(localStorage.getItem(RECENT_LOCATIONS_KEY) || '[]');
      if (Array.isArray(saved)) {
        const cleanedSaved = saved
          .map((item) => {
            const c = cleanPlaceName(item?.city || '');
            const a = cleanPlaceName(item?.area || '');
            const s = (item?.state || '').trim();
            const lbl = formatAreaAndCity(a, c, '') || cleanPlaceName(item?.label || '') || s;
            return { ...item, city: c, area: a, state: s, label: lbl };
          })
          .filter((item) => item.label);
        setRecentLocations(cleanedSaved);
      }
    } catch (err) {
      console.warn('Error loading recent locations:', err);
    }
  }, []);

  const saveRecentLocation = (locObj) => {
    const city = cleanPlaceName(locObj?.city || '');
    const area = cleanPlaceName(locObj?.area || '');
    const state = (locObj?.state || '').trim();
    const label = formatAreaAndCity(area, city, '') || state;
    if (!label) return;

    const entry = { label, state, city, area };

    setRecentLocations((prev) => {
      const filtered = prev.filter((item) => item.label.toLowerCase() !== label.toLowerCase());
      const updated = [entry, ...filtered].slice(0, 5);
      try {
        localStorage.setItem(RECENT_LOCATIONS_KEY, JSON.stringify(updated));
      } catch (err) {
        console.warn('Error saving recent location:', err);
      }
      return updated;
    });
  };

  const applyLocation = (locObj, isManualSelection = true, shouldCloseModal = true, gpsOverrideLabel = '') => {
    const cleanedCity = cleanPlaceName(locObj?.city || '');
    const cleanedArea = cleanPlaceName(locObj?.area || '');
    const cleanedState = (locObj?.state || '').trim();
    const displayLabel = formatAreaAndCity(cleanedArea, cleanedCity, cleanedState);

    const nextState = {
      state: cleanedState,
      city: cleanedCity,
      area: cleanedArea,
      label: displayLabel,
      isManual: isManualSelection,
      gpsLabel: gpsOverrideLabel || detectedGpsLabel || displayLabel,
    };

    hasLockedLocationRef.current = Boolean(displayLabel);
    setLocationLoading(false);
    setLocationStatusMsg('');
    setCurrentLocation(nextState);

    if (displayLabel) {
      saveSessionLocation(nextState);
      saveRecentLocation({ state: cleanedState, city: cleanedCity, area: cleanedArea });
    } else {
      clearSessionLocation();
    }

    setLocationSearchQuery('');
    if (shouldCloseModal) {
      setIsModalOpen(false);
    }
  };

  useEffect(() => {
    const hiddenAds = JSON.parse(localStorage.getItem('alx_reported_ads') || '[]');
    setReportedAdIds(hiddenAds);
  }, []);

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, (currentUser) => {
      setUser(currentUser);
    });
    return () => unsubscribe();
  }, []);

  const resolveLivePlaceFromCoords = async (latitude, longitude) => {
    let subArea = '';
    let mainCity = '';
    let stateName = '';
    let districtName = '';

    const [nomData, bdcData, photonData] = await Promise.all([
      fetchWithTimeout(
        `https://nominatim.openstreetmap.org/reverse?format=json&lat=${latitude}&lon=${longitude}&zoom=18&addressdetails=1&t=${Date.now()}`,
        { headers: { 'Accept-Language': 'en' }, cache: 'no-store' },
        4500
      ),
      fetchWithTimeout(
        `https://api.bigdatacloud.net/data/reverse-geocode-client?latitude=${latitude}&longitude=${longitude}&localityLanguage=en`,
        { cache: 'no-store' },
        4000
      ),
      fetchWithTimeout(
        `https://photon.komoot.io/reverse?lat=${latitude}&lon=${longitude}`,
        { cache: 'no-store' },
        4000
      ),
    ]);

    if (nomData?.address) {
      const addr = nomData.address;
      districtName = cleanPlaceName(addr.state_district || '');
      stateName = addr.state || '';
      mainCity = addr.city || addr.town || addr.municipality || '';
      subArea =
        addr.neighbourhood ||
        addr.suburb ||
        addr.quarter ||
        addr.residential ||
        addr.hamlet ||
        addr.village ||
        addr.city_district ||
        '';

      if (!subArea && addr.road) {
        const roadText = cleanPlaceName(addr.road);
        const areaKeywords = ['puram', 'peta', 'nagar', 'colony', 'layout', 'bazar', 'bazaar', 'enclave'];
        if (areaKeywords.some((k) => roadText.toLowerCase().includes(k))) {
          subArea = roadText
            .replace(/\b(main\s*road|road|street|st|lane|bypass)\b/gi, '')
            .replace(/\s+/g, ' ')
            .trim();
        }
      }
    }

    if (photonData?.features?.length > 0) {
      const pProps = photonData.features[0]?.properties || {};
      if (!mainCity) {
        mainCity = pProps.city || pProps.town || pProps.county || '';
      }
      if (!stateName) {
        stateName = pProps.state || '';
      }
      if (!subArea) {
        subArea = pProps.district || pProps.suburb || pProps.locality || pProps.name || '';
      }
    }

    if (bdcData) {
      const fbLocality = cleanPlaceName(bdcData.locality || '');
      const fbCity = cleanPlaceName(bdcData.city || '');

      if (!mainCity && fbCity && fbCity.toLowerCase() !== districtName.toLowerCase()) {
        mainCity = fbCity;
      }
      if (!subArea && fbLocality && fbLocality.toLowerCase() !== cleanPlaceName(mainCity).toLowerCase()) {
        subArea = fbLocality;
      }
      if (!stateName && bdcData.principalSubdivision) {
        stateName = bdcData.principalSubdivision;
      }
    }

    if (!mainCity && nomData?.address) {
      const addr = nomData.address;
      mainCity = addr.county || addr.state_district || '';
    }

    let cleanedArea = cleanPlaceName(subArea);
    let cleanedCity = cleanPlaceName(mainCity);
    let matchedState = stateName;

    if (cleanedArea && districtName && cleanedArea.toLowerCase() === districtName.toLowerCase()) {
      cleanedArea = '';
    }
    if (cleanedArea && cleanedCity && cleanedArea.toLowerCase() === cleanedCity.toLowerCase()) {
      cleanedArea = '';
    }

    if (stateName) {
      const foundState = sortedStates.find(
        (s) => s.toLowerCase() === stateName.toLowerCase()
      );
      if (foundState) matchedState = foundState;
    }

    return {
      state: matchedState,
      city: cleanedCity,
      area: cleanedArea,
      label: formatAreaAndCity(cleanedArea, cleanedCity, matchedState),
    };
  };

  const fetchFreshLiveLocation = (onResolved, onDone, onError) => {
    if (typeof navigator === 'undefined' || !navigator.geolocation) {
      if (onError) onError('Geolocation not supported');
      if (onDone) onDone();
      return () => {};
    }

    let stopped = false;
    let doneCalled = false;
    let resolvedOnce = false;
    let bestScore = Infinity;
    let pendingLookups = 0;

    const finishOnce = () => {
      if (doneCalled) return;
      doneCalled = true;
      if (onDone) onDone();
    };

    const handleCoords = async (coords) => {
      if (stopped || !coords) return;
      const { latitude, longitude, accuracy } = coords;
      const currentAcc = typeof accuracy === 'number' ? accuracy : 9999;

      if (currentAcc <= bestScore + 200) {
        pendingLookups += 1;
        try {
          const resolved = await resolveLivePlaceFromCoords(latitude, longitude);
          const hasAreaPenalty = resolved.area ? 0 : 120;
          const score = currentAcc + hasAreaPenalty;

          if (resolved.label && score <= bestScore) {
            bestScore = score;
            resolvedOnce = true;
            if (onResolved) {
              onResolved(resolved, currentAcc);
            }
          }
        } finally {
          pendingLookups -= 1;
          if (stopped && pendingLookups === 0) {
            finishOnce();
          }
        }
      }
    };

    const handleGeoError = (err) => {
      console.warn('Geolocation error:', err);
      if (!resolvedOnce && onError) {
        if (err?.code === 1) {
          onError('Location permission denied. Please allow location access in browser/device settings.');
        } else if (err?.code === 2) {
          onError('Location unavailable. Please turn on GPS / Location.');
        } else {
          onError('Location request timed out. Please try again.');
        }
      }
      stopped = true;
      if (pendingLookups === 0) {
        finishOnce();
      }
    };

    navigator.geolocation.getCurrentPosition(
      (pos) => {
        handleCoords(pos.coords).finally(() => {
          stopped = true;
          if (pendingLookups === 0) {
            finishOnce();
          }
        });
      },
      handleGeoError,
      { enableHighAccuracy: true, timeout: 12000, maximumAge: 0 }
    );

    const maxTimer = setTimeout(() => {
      stopped = true;
      if (pendingLookups === 0) {
        finishOnce();
      }
    }, 13000);

    return () => {
      clearTimeout(maxTimer);
      stopped = true;
    };
  };

  useEffect(() => {
    if (initialSessionLoc && initialSessionLoc.isManual && initialSessionLoc.label) {
      hasLockedLocationRef.current = true;
      setLocationLoading(false);
      return;
    }

    let isMounted = true;
    let cleanupGeo = () => {};

    const startDetection = async () => {
      setLocationLoading(true);
      setLocationStatusMsg('');

      try {
        if (navigator?.permissions?.query) {
          const perm = await navigator.permissions.query({ name: 'geolocation' });
          if (perm?.state === 'denied') {
            if (isMounted) {
              setLocationLoading(false);
              setLocationStatusMsg('Location permission blocked');
            }
            return;
          }
        }
      } catch {
        // Ignore permissions API errors and call getCurrentPosition directly
      }

      if (!isMounted) return;

      cleanupGeo = fetchFreshLiveLocation(
        (resolved) => {
          if (!isMounted) return;
          hasLockedLocationRef.current = true;
          setLocationLoading(false);
          setLocationStatusMsg('');
          setDetectedGpsLabel(resolved.label);
          const newLoc = {
            state: resolved.state,
            city: resolved.city,
            area: resolved.area,
            label: resolved.label,
            isManual: false,
            gpsLabel: resolved.label,
          };
          setCurrentLocation(newLoc);
          saveSessionLocation(newLoc);
          saveRecentLocation({
            state: resolved.state,
            city: resolved.city,
            area: resolved.area,
          });
        },
        () => {
          if (isMounted) {
            setLocationLoading(false);
          }
        },
        (errMsg) => {
          if (isMounted) {
            setLocationStatusMsg(errMsg);
            setLocationLoading(false);
          }
        }
      );
    };

    startDetection();

    return () => {
      isMounted = false;
      cleanupGeo();
    };
  }, [initialSessionLoc, sortedStates]);

  const handleUseCurrentLocation = () => {
    if (detectingCurrent) return;

    if (typeof navigator === 'undefined' || !navigator.geolocation) {
      alert('Geolocation is not supported on this device.');
      return;
    }

    clearSessionLocation();
    setDetectingCurrent(true);
    setLocationLoading(true);
    setLocationStatusMsg('');
    let latestResolved = null;

    fetchFreshLiveLocation(
      (resolved) => {
        latestResolved = resolved;
        setDetectedGpsLabel(resolved.label);
        applyLocation(
          {
            state: resolved.state,
            city: resolved.city,
            area: resolved.area,
          },
          false,
          false,
          resolved.label
        );
      },
      () => {
        setDetectingCurrent(false);
        setLocationLoading(false);
        if (latestResolved && latestResolved.label) {
          setTimeout(() => {
            setIsModalOpen(false);
          }, 300);
        }
      },
      (errMsg) => {
        setDetectingCurrent(false);
        setLocationLoading(false);
        setLocationStatusMsg(errMsg);
        alert(errMsg);
      }
    );
  };

  const searchResults = useMemo(() => {
    const q = locationSearchQuery.trim().toLowerCase();
    if (!q) return [];

    const matches = [];
    for (const state of sortedStates) {
      const stateMatch = state.toLowerCase().includes(q);
      const cities = locationData[state] || [];
      for (const city of cities) {
        const cleanC = cleanPlaceName(city);
        if (cleanC.toLowerCase().includes(q) || stateMatch) {
          matches.push({
            label: cleanC,
            state,
            city: cleanC,
            area: '',
          });
          if (matches.length >= 25) return matches;
        }
      }
    }
    return matches;
  }, [locationSearchQuery, sortedStates]);

  useEffect(() => {
    setLoading(true);
    const adsCollectionRef = collection(db, 'ads');
    const q = query(adsCollectionRef, orderBy('createdAt', 'desc'));

    const unsubscribe = onSnapshot(q, (snapshot) => {
      const adsData = snapshot.docs.map(doc => ({
        id: doc.id,
        ...doc.data()
      }));
      setAds(adsData);
      setLoading(false);
    }, (error) => {
      console.error("Firestore Error:", error);
      setLoading(false);
    });

    return () => unsubscribe();
  }, []);

  useEffect(() => {
    if (!ads) {
      setFilteredAds([]);
      return;
    }

    let result = [...ads];

    result = result.filter(ad => {
      const isPaid = ad.paymentStatus === 'PAID';
      const isApproved = ad.status === 'APPROVED' || ad.status === 'ACTIVE';
      const isValidStatus = ad.status !== 'PENDING_PAYMENT' && ad.paymentStatus !== 'UNPAID' && ad.paymentStatus !== 'FAILED';
      const isNotDisabled = ad.status !== 'disabled' && ad.status !== 'EXPIRED' && !ad.isDisabled;
      const isNotReportedByUser = !reportedAdIds.includes(ad.id);

      return isPaid && isApproved && isValidStatus && isNotDisabled && isNotReportedByUser;
    });

    if (selectedSegment) {
      const segmentObj = SEGMENTS.find(s => s.id === selectedSegment);
      const selectedName = segmentObj ? segmentObj.name.toLowerCase() : '';
      const selectedId = selectedSegment.toLowerCase();

      result = result.filter(ad => {
        const adCategory = (ad.category || ad.segment || '').toLowerCase();
        return (
          adCategory === selectedId ||
          adCategory === selectedName ||
          adCategory.includes(selectedName) ||
          selectedName.includes(adCategory)
        );
      });
    }

    const targetCity = cleanPlaceName(currentLocation.city || '').toLowerCase();
    const targetArea = cleanPlaceName(currentLocation.area || '').toLowerCase();
    const targetState = (currentLocation.state || '').trim().toLowerCase();

    if (targetCity || targetArea || targetState) {
      let locationMatches = [...result];

      if (targetState) {
        const byState = locationMatches.filter((ad) => {
          const adState = (ad.state || ad.locationState || '').toLowerCase();
          return adState.includes(targetState);
        });
        if (byState.length > 0) {
          locationMatches = byState;
        }
      }

      if (targetCity || targetArea) {
        const byPlace = locationMatches.filter((ad) => {
          const adCity = cleanPlaceName(ad.city || ad.locationCity || '').toLowerCase();
          const adLoc = cleanPlaceName(ad.location || '').toLowerCase();
          const matchCity = targetCity && (adCity.includes(targetCity) || adLoc.includes(targetCity));
          const matchArea = targetArea && (adCity.includes(targetArea) || adLoc.includes(targetArea));
          return Boolean(matchCity || matchArea);
        });

        if (byPlace.length > 0) {
          result = byPlace;
        } else if (currentLocation.isManual) {
          result = locationMatches;
        }
      } else if (currentLocation.isManual && targetState) {
        result = locationMatches;
      }
    }

    if (searchQuery.trim().length > 0) {
      const text = searchQuery.toLowerCase().trim();

      result = result.filter(ad => {
        const title = (ad.title || '').toLowerCase();
        const category = (ad.category || ad.segment || '').toLowerCase();
        const city = (ad.city || ad.locationCity || ad.location || '').toLowerCase();
        const state = (ad.state || ad.locationState || '').toLowerCase();
        const description = (ad.description || '').toLowerCase();

        return (
          title.includes(text) ||
          category.includes(text) ||
          city.includes(text) ||
          state.includes(text) ||
          description.includes(text)
        );
      });
    }

    setFilteredAds(result);
  }, [searchQuery, selectedSegment, currentLocation, ads, reportedAdIds]);

  const toggleFavorite = (id) => {
    if (favorites.includes(id)) {
      setFavorites(favorites.filter(favId => favId !== id));
    } else {
      setFavorites([...favorites, id]);
    }
  };

  const handleOpenReportModal = (ad) => {
    setSelectedAdForReport(ad);
    setReportModalOpen(true);
  };

  const handleReportSuccess = (reportedId) => {
    setReportedAdIds(prev => [...prev, reportedId]);
  };

  const openLocationModal = () => {
    setLocationSearchQuery('');
    setModalStep('state');
    setIsModalOpen(true);
  };

  const activePlaceLabel =
    currentLocation.label ||
    formatAreaAndCity(currentLocation.area, currentLocation.city, currentLocation.state) ||
    locationStatusMsg;

  return (
    <div className="min-h-screen bg-gray-50 pb-32 w-full overflow-x-hidden relative">

      {/* Smooth Zoom-In / Zoom-Out Banner Animation */}
      <style>{`
        @keyframes alxBannerZoom {
          0%, 100% {
            transform: scale(1);
          }
          50% {
            transform: scale(1.03);
          }
        }
        .alx-banner-zoom {
          animation: alxBannerZoom 3.2s ease-in-out infinite;
          transform-origin: center center;
          will-change: transform;
        }
      `}</style>

      <Header
        locationLoading={locationLoading}
        currentLocation={{
          area: currentLocation.area,
          city: currentLocation.city,
          state: currentLocation.state,
          label: activePlaceLabel,
        }}
        openLocationModal={openLocationModal}
        searchQuery={searchQuery}
        setSearchQuery={setSearchQuery}
        favoritesCount={favorites.length}
        selectedSegment={selectedSegment}
        setSelectedSegment={setSelectedSegment}
      />

      {/* OLX-Style Location Modal */}
      {isModalOpen && (
        <div className="fixed inset-0 z-50 bg-black/50 flex flex-col justify-end sm:justify-center sm:items-center p-0 sm:p-4">
          <div className="bg-white h-[88vh] sm:h-[78vh] w-full sm:max-w-md rounded-t-2xl sm:rounded-xl flex flex-col overflow-hidden shadow-xl">

            {/* Top Header */}
            <div className="flex items-center px-4 py-3.5 border-b border-gray-200 bg-white">
              {modalStep === 'city' ? (
                <button
                  type="button"
                  onClick={() => setModalStep('state')}
                  className="mr-3 text-gray-700 hover:bg-gray-100 p-1 rounded-full cursor-pointer"
                >
                  <ArrowLeft size={22} />
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() => setIsModalOpen(false)}
                  className="mr-3 text-gray-700 hover:bg-gray-100 p-1 rounded-full cursor-pointer"
                >
                  <X size={22} />
                </button>
              )}
              <h2 className="text-base font-bold text-gray-900 flex-1">
                {modalStep === 'city' ? `Select City (${tempState})` : 'Location'}
              </h2>
            </div>

            {modalStep === 'state' ? (
              <div className="flex-1 overflow-y-auto bg-white">
                <div className="px-4 pt-3 pb-2">
                  <div className="relative flex items-center">
                    <Search size={17} className="absolute left-3 text-gray-400" />
                    <input
                      type="text"
                      value={locationSearchQuery}
                      onChange={(e) => setLocationSearchQuery(e.target.value)}
                      placeholder="Search city, area or neighbourhood"
                      className="w-full pl-9 pr-8 py-2.5 border border-gray-300 rounded-lg text-sm outline-none focus:border-blue-600 transition"
                    />
                    {locationSearchQuery && (
                      <button
                        type="button"
                        onClick={() => setLocationSearchQuery('')}
                        className="absolute right-2.5 text-gray-400 hover:text-gray-600 cursor-pointer"
                      >
                        <X size={15} />
                      </button>
                    )}
                  </div>
                </div>

                {locationSearchQuery.trim().length > 0 ? (
                  <div className="divide-y divide-gray-100 border-t border-gray-100 mt-1">
                    {searchResults.length === 0 ? (
                      <div className="p-6 text-center text-xs text-gray-500">
                        No matching city or state found.
                      </div>
                    ) : (
                      searchResults.map((item, idx) => (
                        <div
                          key={`${item.label}-${idx}`}
                          onClick={() => applyLocation(item, true, true)}
                          className="flex items-center gap-2.5 px-4 py-3 cursor-pointer hover:bg-gray-50"
                        >
                          <MapPin size={16} className="text-gray-500 flex-shrink-0" />
                          <span className="text-sm text-gray-800">{item.label}</span>
                        </div>
                      ))
                    )}
                  </div>
                ) : (
                  <>
                    <div
                      onClick={handleUseCurrentLocation}
                      className="flex items-start gap-3 px-4 py-3.5 border-b border-gray-200 cursor-pointer hover:bg-blue-50/40 transition"
                    >
                      {detectingCurrent ? (
                        <Loader2 size={20} className="text-blue-600 animate-spin mt-0.5 flex-shrink-0" />
                      ) : (
                        <LocateFixed size={20} className="text-blue-600 mt-0.5 flex-shrink-0" />
                      )}
                      <div className="min-w-0 flex-1">
                        <p className="text-sm font-bold text-blue-600">
                          {detectingCurrent ? 'Detecting current location...' : 'Use current location'}
                        </p>
                        <p className="text-xs text-gray-500 truncate mt-0.5">
                          {detectedGpsLabel || currentLocation.label || locationStatusMsg || 'Tap to detect GPS location'}
                        </p>
                      </div>
                    </div>

                    {recentLocations.length > 0 && (
                      <div className="border-b-8 border-gray-100 pb-2">
                        <div className="px-4 pt-3 pb-1.5 flex items-center justify-between">
                          <span className="text-[11px] font-bold text-gray-400 uppercase tracking-wider">
                            Recently Used
                          </span>
                        </div>
                        <div className="divide-y divide-gray-100">
                          {recentLocations.map((item, idx) => (
                            <div
                              key={`${item.label}-${idx}`}
                              onClick={() => applyLocation(item, true, true)}
                              className="flex items-center gap-3 px-4 py-3 cursor-pointer hover:bg-gray-50 transition"
                            >
                              <MapPin size={17} className="text-gray-700 flex-shrink-0" />
                              <span className="text-sm font-medium text-gray-800 truncate">
                                {item.label}
                              </span>
                            </div>
                          ))}
                        </div>
                      </div>
                    )}

                    <div>
                      <div className="px-4 pt-3 pb-1.5">
                        <span className="text-[11px] font-bold text-gray-400 uppercase tracking-wider">
                          Choose State
                        </span>
                      </div>

                      <div
                        onClick={() => applyLocation({ state: '', city: '', area: '' }, false, true)}
                        className="px-4 py-3.5 border-b border-gray-100 cursor-pointer hover:bg-gray-50 font-bold text-blue-600 text-sm"
                      >
                        All in India
                      </div>

                      {sortedStates.map((state) => (
                        <div
                          key={state}
                          onClick={() => {
                            setTempState(state);
                            setModalStep('city');
                          }}
                          className="flex items-center justify-between px-4 py-3.5 border-b border-gray-100 cursor-pointer hover:bg-gray-50"
                        >
                          <span className="text-sm font-medium text-gray-700">{state}</span>
                          <ChevronRight size={16} className="text-gray-400" />
                        </div>
                      ))}
                    </div>
                  </>
                )}
              </div>
            ) : (
              <div className="flex-1 overflow-y-auto bg-white">
                <div
                  onClick={() => applyLocation({ state: tempState, city: '', area: '' }, true, true)}
                  className="px-4 py-3.5 border-b border-gray-100 cursor-pointer hover:bg-gray-50 font-bold text-blue-600 text-sm"
                >
                  All Cities ({tempState})
                </div>
                {(locationData[tempState] || [])
                  .sort((a, b) => a.localeCompare(b))
                  .map((city) => {
                    const cleanC = cleanPlaceName(city);
                    return (
                      <div
                        key={city}
                        onClick={() => applyLocation({ state: tempState, city: cleanC, area: '' }, true, true)}
                        className="px-4 py-3.5 border-b border-gray-100 cursor-pointer hover:bg-gray-50 text-sm text-gray-700"
                      >
                        {cleanC}
                      </div>
                    );
                  })}
              </div>
            )}
          </div>
        </div>
      )}

      {/* Content Section */}
      <div className="max-w-6xl mx-auto px-4 mt-5">

        {/* Top Banner Place */}
        <div
          role="button"
          tabIndex={0}
          onClick={handleBannerAction}
          onKeyDown={(e) => e.key === 'Enter' && handleBannerAction()}
          className="w-full mb-5 rounded-xl overflow-hidden shadow-sm border border-gray-200 cursor-pointer bg-[#eaf6fc]"
        >
          <img
            src={promoBannerImg}
            alt="ALX Bharat - Sell your old items, post for just ₹100 only"
            className="w-full h-auto object-contain block alx-banner-zoom"
          />
        </div>

        <div className="flex justify-between items-center mb-3.5">
          <h3 className="text-sm font-bold text-gray-800">
            {selectedSegment
              ? `${SEGMENTS.find(s => s.id === selectedSegment)?.name || ''} Ads`
              : currentLocation.label
              ? `Fresh Ads in ${currentLocation.label}`
              : 'All Fresh Ads'
            }
          </h3>
          {(selectedSegment || searchQuery || currentLocation.label) && (
            <button
              onClick={() => {
                setSelectedSegment('');
                setSearchQuery('');
                applyLocation({ state: '', city: '', area: '' }, false, false);
              }}
              className="text-xs font-bold text-blue-600 bg-blue-50 hover:bg-blue-100 px-2.5 py-1 rounded-md transition-all flex items-center gap-1"
            >
              <RefreshCw size={12} />
              Show All
            </button>
          )}
        </div>

        {loading ? (
          <div className="text-center py-10 text-sm text-gray-400 flex flex-col items-center gap-2">
            <Loader2 size={24} className="animate-spin text-blue-500" />
            <span>Loading ads...</span>
          </div>
        ) : filteredAds.length === 0 ? (
          <div className="text-center py-12 bg-white rounded-xl text-sm text-gray-500 shadow-sm border border-gray-100 flex flex-col items-center gap-3 px-4">
            <p>No ads found matching your criteria.</p>
            <button
              onClick={() => {
                setSelectedSegment('');
                setSearchQuery('');
                applyLocation({ state: '', city: '', area: '' }, false, false);
              }}
              className="bg-blue-600 text-white px-4 py-2 rounded-lg text-xs font-bold shadow hover:bg-blue-700 transition-all"
            >
              View All Ads
            </button>
          </div>
        ) : (
          <div className="grid grid-cols-2 gap-3.5 w-full">
            {filteredAds.map((ad) => (
              <AdCard
                key={ad.id}
                ad={ad}
                isFavorite={favorites.includes(ad.id)}
                onFavoriteToggle={() => toggleFavorite(ad.id)}
                onReportClick={() => handleOpenReportModal(ad)}
              />
            ))}
          </div>
        )}

        {/* Bottom Banner Place */}
        <div
          role="button"
          tabIndex={0}
          onClick={handleBannerAction}
          onKeyDown={(e) => e.key === 'Enter' && handleBannerAction()}
          className="w-full mt-6 rounded-xl overflow-hidden shadow-sm border border-gray-200 cursor-pointer bg-[#eaf6fc]"
        >
          <img
            src={promoBannerImg}
            alt="ALX Bharat - Sell your old items, post for just ₹100 only"
            className="w-full h-auto object-contain block alx-banner-zoom"
          />
        </div>

      </div>

      {/* Report Modal */}
      <ReportModal
        isOpen={reportModalOpen}
        onClose={() => setReportModalOpen(false)}
        ad={selectedAdForReport}
        onReportSuccess={handleReportSuccess}
      />

      <BottomNav />

    </div>
  );
};

export default Home;
