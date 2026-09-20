import React, { useEffect, useRef, useState, useCallback } from 'react';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import {
  Search,
  Sparkles,
  ExternalLink,
  LocateFixed,
  Loader2,
  MapPin,
  X,
  Compass,
  Check,
  Building2,
  Link2,
  Globe,
  Info,
} from 'lucide-react';
import { apiClient } from '../../api/client';

// Fix Vite leaflet default icon marker assets
delete (L.Icon.Default.prototype as any)._getIconUrl;
L.Icon.Default.mergeOptions({
  iconRetinaUrl: 'https://unpkg.com/leaflet@1.9.4/dist/images/marker-icon-2x.png',
  iconUrl: 'https://unpkg.com/leaflet@1.9.4/dist/images/marker-icon.png',
  shadowUrl: 'https://unpkg.com/leaflet@1.9.4/dist/images/marker-shadow.png',
});

export interface VenueLocation {
  latitude?: number;
  longitude?: number;
  address?: string;
  city?: string;
}

interface VenueLocationPickerProps {
  latitude?: number;
  longitude?: number;
  onChange: (coords: { latitude: number; longitude: number; city?: string; address?: string }) => void;
  defaultCity?: string;
  defaultAddress?: string;
}

interface SearchResultItem {
  place_id: number;
  lat: string;
  lon: string;
  display_name: string;
  name?: string;
  type?: string;
  address?: {
    city?: string;
    city_district?: string;
    state?: string;
    county?: string;
    road?: string;
    suburb?: string;
    country?: string;
  };
}

// Preset popular Indonesian event venues
const POPULAR_VENUES = [
  { name: 'Gelora Bung Karno (GBK)', city: 'Jakarta Pusat', lat: -6.2183, lng: 106.8025 },
  { name: 'Jakarta Int. Stadium (JIS)', city: 'Jakarta Utara', lat: -6.1256, lng: 106.8606 },
  { name: 'ICE BSD City', city: 'Tangerang', lat: -6.3005, lng: 106.6375 },
  { name: 'JIExpo Kemayoran', city: 'Jakarta Pusat', lat: -6.1492, lng: 106.8524 },
  { name: 'Stadion Si Jalak Harupat', city: 'Bandung', lat: -7.0006, lng: 107.5317 },
  { name: 'Gelora Bung Tomo (GBT)', city: 'Surabaya', lat: -7.2281, lng: 112.6206 },
  { name: 'GWK Cultural Park', city: 'Badung, Bali', lat: -8.8105, lng: 115.1668 },
  { name: 'Jogja Expo Center (JEC)', city: 'Yogyakarta', lat: -7.7981, lng: 110.4044 },
];

export const VenueLocationPicker: React.FC<VenueLocationPickerProps> = ({
  latitude,
  longitude,
  onChange,
  defaultCity,
  defaultAddress,
}) => {
  const mapContainerRef = useRef<HTMLDivElement>(null);
  const mapInstanceRef = useRef<L.Map | null>(null);

  // Default Jakarta Monas coordinates if none provided
  const initialLat = latitude && !isNaN(latitude) ? latitude : -6.2088;
  const initialLng = longitude && !isNaN(longitude) ? longitude : 106.8456;

  const [currentLat, setCurrentLat] = useState<number>(initialLat);
  const [currentLng, setCurrentLng] = useState<number>(initialLng);
  const [isMapMoving, setIsMapMoving] = useState<boolean>(false);

  // Active Picker Method Tab: 'maps' (Peta/Search/GPS) or 'gmaps_link' (Tautan Google Maps)
  const [activeMethod, setActiveMethod] = useState<'maps' | 'gmaps_link'>('maps');

  // Method 1: Place Search State
  const [searchInput, setSearchInput] = useState<string>('');
  const [searchResults, setSearchResults] = useState<SearchResultItem[]>([]);
  const [isSearching, setIsSearching] = useState<boolean>(false);
  const [isDropdownOpen, setIsDropdownOpen] = useState<boolean>(false);

  // Method 2: Google Maps Link Input State
  const [gmapsLinkInput, setGmapsLinkInput] = useState<string>('');
  const [gmapsLinkError, setGmapsLinkError] = useState<string | null>(null);
  const [isResolvingGmapsLink, setIsResolvingGmapsLink] = useState<boolean>(false);

  // General Status & Geocoding States
  const [isLocating, setIsLocating] = useState<boolean>(false);
  const [isReverseGeocoding, setIsReverseGeocoding] = useState<boolean>(false);
  const [detectedAddress, setDetectedAddress] = useState<string>(defaultAddress || '');
  const [detectedCity, setDetectedCity] = useState<string>(defaultCity || '');
  const [statusMessage, setStatusMessage] = useState<{ text: string; type: 'success' | 'error' } | null>(null);

  const reverseGeocodeTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const searchDebounceRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  // Helper to notify parent and trigger reverse geocoding
  const handleLocationSettled = useCallback(
    (lat: number, lng: number) => {
      setCurrentLat(lat);
      setCurrentLng(lng);

      if (reverseGeocodeTimeoutRef.current) {
        clearTimeout(reverseGeocodeTimeoutRef.current);
      }

      // Reverse geocode debounced (350ms) after panning stops
      setIsReverseGeocoding(true);
      reverseGeocodeTimeoutRef.current = setTimeout(() => {
        fetch(
          `https://nominatim.openstreetmap.org/reverse?format=json&lat=${lat}&lon=${lng}&zoom=18&addressdetails=1`
        )
          .then((res) => res.json())
          .then((data) => {
            setIsReverseGeocoding(false);
            const city =
              data?.address?.city ||
              data?.address?.city_district ||
              data?.address?.county ||
              data?.address?.state ||
              defaultCity ||
              '';
            const address = data?.display_name || defaultAddress || '';
            setDetectedAddress(address);
            setDetectedCity(city);
            onChange({ latitude: lat, longitude: lng, city, address });
          })
          .catch(() => {
            setIsReverseGeocoding(false);
            onChange({ latitude: lat, longitude: lng });
          });
      }, 350);
    },
    [defaultCity, defaultAddress, onChange]
  );

  // Sync external props changes
  useEffect(() => {
    if (latitude && !isNaN(latitude) && longitude && !isNaN(longitude)) {
      if (Math.abs(latitude - currentLat) > 0.00005 || Math.abs(longitude - currentLng) > 0.00005) {
        setCurrentLat(latitude);
        setCurrentLng(longitude);
        if (mapInstanceRef.current) {
          mapInstanceRef.current.panTo([latitude, longitude]);
        }
      }
    }
  }, [latitude, longitude]);

  // Initialize Leaflet Map
  useEffect(() => {
    if (!mapContainerRef.current) return;

    if (!mapInstanceRef.current) {
      const map = L.map(mapContainerRef.current, {
        center: [currentLat, currentLng],
        zoom: 15,
        zoomControl: true,
      });

      // OpenStreetMap Tiles
      L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
        attribution: '&copy; OpenStreetMap contributors',
        maxZoom: 19,
      }).addTo(map);

      // Event: Map Dragging / Panning (Geser Peta)
      map.on('movestart', () => {
        setIsMapMoving(true);
      });

      map.on('move', () => {
        const center = map.getCenter();
        setCurrentLat(center.lat);
        setCurrentLng(center.lng);
      });

      map.on('moveend', () => {
        setIsMapMoving(false);
        const center = map.getCenter();
        handleLocationSettled(center.lat, center.lng);
      });

      // Event: Map Click (Pans smoothly to clicked point so center pin lands on it)
      map.on('click', (e: L.LeafletMouseEvent) => {
        map.panTo(e.latlng, { animate: true, duration: 0.5 });
      });

      mapInstanceRef.current = map;

      // Invalidate size to handle modal transitions
      setTimeout(() => {
        map.invalidateSize();
      }, 350);
    }

    return () => {
      if (mapInstanceRef.current) {
        mapInstanceRef.current.remove();
        mapInstanceRef.current = null;
      }
      if (reverseGeocodeTimeoutRef.current) {
        clearTimeout(reverseGeocodeTimeoutRef.current);
      }
      if (searchDebounceRef.current) {
        clearTimeout(searchDebounceRef.current);
      }
    };
  }, []);

  // Parse Google Maps URL, raw coordinates, DMS, or embed iframe
  const parseGoogleMapsOrCoords = (rawText: string): { lat: number; lng: number } | null => {
    let raw = rawText.trim();
    if (!raw) return null;

    // Extract src from <iframe src="..."> if user pasted embed HTML
    const iframeMatch = raw.match(/<iframe[^>]+src=["']([^"']+)["']/i);
    if (iframeMatch) {
      raw = iframeMatch[1];
    }

    let decoded = raw;
    try {
      decoded = decodeURIComponent(raw);
    } catch {
      // ignore decode error
    }

    // Pattern 1: Raw decimal coordinates "-6.2183, 106.8025" or "-6.2183 106.8025"
    const coordMatch = decoded.match(/(-?\d+\.\d+)\s*[, ]\s*(-?\d+\.\d+)/);
    if (coordMatch) {
      const lat = parseFloat(coordMatch[1]);
      const lng = parseFloat(coordMatch[2]);
      if (lat >= -90 && lat <= 90 && lng >= -180 && lng <= 180) {
        return { lat, lng };
      }
    }

    // Pattern 2: DMS (Degrees Minutes Seconds) e.g. 6°13'05.9"S 106°48'09.0"E
    const dmsRegex = /(\d+)[°\s]+(\d+)['\s]+([\d.]+)?["\s]*([NSns])\s*[,]?\s*(\d+)[°\s]+(\d+)['\s]+([\d.]+)?["\s]*([EWew])/;
    const dmsMatch = decoded.match(dmsRegex);
    if (dmsMatch) {
      let lat = parseInt(dmsMatch[1], 10) + parseInt(dmsMatch[2], 10) / 60 + parseFloat(dmsMatch[3] || '0') / 3600;
      if (dmsMatch[4].toUpperCase() === 'S') lat = -lat;
      let lng = parseInt(dmsMatch[5], 10) + parseInt(dmsMatch[6], 10) / 60 + parseFloat(dmsMatch[7] || '0') / 3600;
      if (dmsMatch[8].toUpperCase() === 'W') lng = -lng;
      return { lat, lng };
    }

    // Pattern 3: Google Maps @lat,lng (e.g. /@ -6.2183387,106.8018375,17z)
    const atMatch = decoded.match(/@(-?\d+\.\d+),(-?\d+\.\d+)/);
    if (atMatch) {
      return { lat: parseFloat(atMatch[1]), lng: parseFloat(atMatch[2]) };
    }

    // Pattern 4: Google Maps query ?q=lat,lng or &query=lat,lng or ll=lat,lng or center=lat,lng
    const qMatch = decoded.match(/[?&](?:q|query|ll|center)=(-?\d+\.\d+)[, ]+(-?\d+\.\d+)/);
    if (qMatch) {
      return { lat: parseFloat(qMatch[1]), lng: parseFloat(qMatch[2]) };
    }

    // Pattern 5: Embed tokens !3d<lat> and !(2d|4d)<lng> in any order
    const latMatch = decoded.match(/!3d(-?\d+\.\d+)/);
    const lngMatch = decoded.match(/!(?:2d|4d)(-?\d+\.\d+)/);
    if (latMatch && lngMatch) {
      const lat = parseFloat(latMatch[1]);
      const lng = parseFloat(lngMatch[1]);
      if (lat >= -90 && lat <= 90 && lng >= -180 && lng <= 180) {
        return { lat, lng };
      }
    }

    // Pattern 6: staticmap center
    const staticMatch = decoded.match(/staticmap\?center=(-?\d+\.\d+)(?:%2C|,)(-?\d+\.\d+)/);
    if (staticMatch) {
      const lat = parseFloat(staticMatch[1]);
      const lng = parseFloat(staticMatch[2]);
      if (lat >= -90 && lat <= 90 && lng >= -180 && lng <= 180) {
        return { lat, lng };
      }
    }

    return null;
  };

  // Fly to specific location
  const flyToLocation = (lat: number, lng: number, addressHint?: string, cityHint?: string) => {
    if (mapInstanceRef.current) {
      mapInstanceRef.current.flyTo([lat, lng], 16, { duration: 1.2 });
    }
    setCurrentLat(lat);
    setCurrentLng(lng);
    if (addressHint) setDetectedAddress(addressHint);
    if (cityHint) setDetectedCity(cityHint);
    onChange({ latitude: lat, longitude: lng, city: cityHint, address: addressHint });
    handleLocationSettled(lat, lng);
  };

  // Perform search query (Nominatim Place Search)
  const performSearch = (query: string) => {
    const trimmed = query.trim();
    if (!trimmed) {
      setSearchResults([]);
      setIsDropdownOpen(false);
      return;
    }

    // Check if user accidentally pasted a Google Maps link or coordinates into search bar
    const parsedCoords = parseGoogleMapsOrCoords(trimmed);
    if (parsedCoords) {
      flyToLocation(parsedCoords.lat, parsedCoords.lng);
      setStatusMessage({
        text: `Koordinat terdeteksi dari link/angka: (${parsedCoords.lat.toFixed(5)}, ${parsedCoords.lng.toFixed(5)})`,
        type: 'success',
      });
      setIsDropdownOpen(false);
      setTimeout(() => setStatusMessage(null), 4000);
      return;
    }

    const isGmapsURL =
      trimmed.includes('maps.google.') ||
      trimmed.includes('maps.app.goo.gl') ||
      trimmed.includes('goo.gl/maps') ||
      trimmed.includes('google.com/maps');

    if (isGmapsURL) {
      setIsSearching(true);
      apiClient
        .post<{ success: boolean; data?: { lat: number; lng: number; name?: string; address?: string; city?: string } }>(
          '/venues/resolve-gmaps',
          { url: trimmed }
        )
        .then((res) => {
          setIsSearching(false);
          if (res.data?.success && res.data?.data) {
            const loc = res.data.data;
            flyToLocation(loc.lat, loc.lng, loc.address || loc.name, loc.city);
            setStatusMessage({
              text: `Koordinat Google Maps terdeteksi: (${loc.lat.toFixed(5)}, ${loc.lng.toFixed(5)})`,
              type: 'success',
            });
            setIsDropdownOpen(false);
            setTimeout(() => setStatusMessage(null), 4000);
          }
        })
        .catch(() => {
          setIsSearching(false);
        });
      return;
    }

    // Query Nominatim Place Search API
    setIsSearching(true);
    fetch(
      `https://nominatim.openstreetmap.org/search?format=json&q=${encodeURIComponent(
        trimmed
      )}&countrycodes=id&limit=6&addressdetails=1`
    )
      .then((res) => res.json())
      .then((data: SearchResultItem[]) => {
        setIsSearching(false);
        if (Array.isArray(data) && data.length > 0) {
          setSearchResults(data);
          setIsDropdownOpen(true);
        } else {
          setSearchResults([]);
          setIsDropdownOpen(false);
          setStatusMessage({
            text: `Lokasi "${trimmed}" tidak ditemukan. Coba nama gedung, stadion, atau gunakan link Google Maps.`,
            type: 'error',
          });
          setTimeout(() => setStatusMessage(null), 4000);
        }
      })
      .catch(() => {
        setIsSearching(false);
        setIsDropdownOpen(false);
      });
  };

  // Handle Search Input Change with Debounce
  const handleSearchInputChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const value = e.target.value;
    setSearchInput(value);

    if (searchDebounceRef.current) {
      clearTimeout(searchDebounceRef.current);
    }

    if (value.trim().length >= 3) {
      searchDebounceRef.current = setTimeout(() => {
        performSearch(value);
      }, 450);
    } else {
      setSearchResults([]);
      setIsDropdownOpen(false);
    }
  };

  // Select search result
  const handleSelectResult = (item: SearchResultItem) => {
    const lat = parseFloat(item.lat);
    const lng = parseFloat(item.lon);
    const city =
      item.address?.city ||
      item.address?.city_district ||
      item.address?.county ||
      item.address?.state ||
      '';
    const address = item.display_name;

    setSearchInput(item.name || item.display_name.split(',')[0]);
    setIsDropdownOpen(false);
    flyToLocation(lat, lng, address, city);
    setStatusMessage({
      text: `Lokasi terpilih: ${item.name || 'Titik Peta'}`,
      type: 'success',
    });
    setTimeout(() => setStatusMessage(null), 3500);
  };

  // Method 2: Handle Explicit Google Maps Link Extraction (with backend resolver)
  const handleApplyGoogleMapsLink = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    setGmapsLinkError(null);

    let raw = gmapsLinkInput.trim();
    if (!raw) {
      setGmapsLinkError('Silakan tempel tautan Google Maps atau koordinat terlebih dahulu.');
      return;
    }

    // Extract src from <iframe src="..."> if user pasted the embed snippet
    const iframeMatch = raw.match(/<iframe[^>]+src=["']([^"']+)["']/i);
    if (iframeMatch) {
      raw = iframeMatch[1];
    }

    // Check if it's a shortlink (maps.app.goo.gl or goo.gl/maps)
    const isShortLink = raw.includes('maps.app.goo.gl') || raw.includes('goo.gl/maps');

    // Attempt local fast parse if it's not a shortlink without coordinates
    const parsed = !isShortLink ? parseGoogleMapsOrCoords(raw) : null;
    if (parsed) {
      flyToLocation(parsed.lat, parsed.lng);
      setStatusMessage({
        text: `Sukses! Koordinat (${parsed.lat.toFixed(5)}, ${parsed.lng.toFixed(5)}) berhasil diterapkan dari Google Maps.`,
        type: 'success',
      });
      setGmapsLinkInput('');
      setActiveMethod('maps');
      setTimeout(() => setStatusMessage(null), 4500);
      return;
    }

    // If local parse didn't find coordinates, or it's a shortlink/place link, call backend resolve-gmaps
    setIsResolvingGmapsLink(true);
    try {
      const response = await apiClient.post<{
        success: boolean;
        data?: {
          lat: number;
          lng: number;
          name?: string;
          address?: string;
          city?: string;
        };
      }>('/venues/resolve-gmaps', { url: raw });

      if (response.data?.success && response.data?.data) {
        const loc = response.data.data;
        flyToLocation(loc.lat, loc.lng, loc.address || loc.name, loc.city);
        setStatusMessage({
          text: `Sukses! Lokasi "${loc.name || 'Titik Google Maps'}" (${loc.lat.toFixed(5)}, ${loc.lng.toFixed(5)}) berhasil terdeteksi.`,
          type: 'success',
        });
        setGmapsLinkInput('');
        setActiveMethod('maps');
        setTimeout(() => setStatusMessage(null), 5000);
      } else {
        throw new Error('Gagal mendeteksi koordinat.');
      }
    } catch (err: any) {
      const errMsg =
        err?.response?.data?.error?.message ||
        err?.response?.data?.message ||
        'Tautan Google Maps tidak dapat dideteksi. Pastikan tautan valid (contoh: https://maps.app.goo.gl/... atau koordinat -6.2183, 106.8025).';
      setGmapsLinkError(errMsg);
    } finally {
      setIsResolvingGmapsLink(false);
    }
  };

  // "Gunakan Lokasi Saya" (Device GPS Geolocation)
  const handleUseCurrentLocation = () => {
    if (!navigator.geolocation) {
      setStatusMessage({
        text: 'Perangkat atau browser Anda tidak mendukung fitur GPS Geolocation.',
        type: 'error',
      });
      return;
    }

    setIsLocating(true);
    navigator.geolocation.getCurrentPosition(
      (position) => {
        setIsLocating(false);
        const lat = position.coords.latitude;
        const lng = position.coords.longitude;
        flyToLocation(lat, lng);
        setStatusMessage({
          text: 'Berhasil mendeteksi lokasi GPS perangkat Anda!',
          type: 'success',
        });
        setTimeout(() => setStatusMessage(null), 3500);
      },
      (error) => {
        setIsLocating(false);
        let errorMsg = 'Gagal mendeteksi lokasi GPS.';
        if (error.code === error.PERMISSION_DENIED) {
          errorMsg = 'Izin akses lokasi ditolak oleh browser. Harap aktifkan izin lokasi.';
        } else if (error.code === error.TIMEOUT) {
          errorMsg = 'Waktu permintaan lokasi GPS habis. Coba lagi.';
        }
        setStatusMessage({ text: errorMsg, type: 'error' });
        setTimeout(() => setStatusMessage(null), 4000);
      },
      { enableHighAccuracy: true, timeout: 10000, maximumAge: 30000 }
    );
  };

  // Google Maps external URL
  const googleMapsUrl = `https://www.google.com/maps?q=${currentLat},${currentLng}`;

  return (
    <div className="space-y-3.5 rounded-3xl border border-stone-200 dark:border-white/10 bg-stone-50/70 dark:bg-black/25 p-4 sm:p-5 shadow-xs">
      {/* Header Bar: Title & Global Actions */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
        <div className="flex items-center gap-2.5">
          <div className="flex h-9 w-9 items-center justify-center rounded-2xl bg-gradient-to-br from-red-600 to-rose-600 text-white shadow-md">
            <Compass className="h-5 w-5" />
          </div>
          <div>
            <h4 className="text-xs font-black text-stone-900 dark:text-white uppercase tracking-wider flex items-center gap-1.5">
              <span>Peta Lokasi & Koordinat Venue</span>
              <span className="text-[10px] px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-800 dark:bg-emerald-950/80 dark:text-emerald-300 font-black">
                Leaflet + Google Maps
              </span>
            </h4>
            <p className="text-[11px] text-stone-500 dark:text-slate-400">
              Bisa geser & cari lewat peta, atau tempel tautan Google Maps langsung.
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          {/* External Google Maps Link Button */}
          <a
            href={googleMapsUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-stone-300 dark:border-white/15 bg-white dark:bg-white/5 text-[11px] font-bold text-stone-700 dark:text-slate-200 hover:bg-stone-100 dark:hover:bg-white/10 transition shadow-2xs"
            title="Buka titik koordinat saat ini di Google Maps"
          >
            <ExternalLink className="h-3.5 w-3.5 text-red-500" />
            <span>Buka Google Maps</span>
          </a>
        </div>
      </div>

      {/* Dual Method Tabs: 1. Lewat Maps | 2. Lewat Link Google Maps */}
      <div className="grid grid-cols-2 p-1 rounded-2xl bg-stone-200/70 dark:bg-white/10 gap-1 text-xs">
        <button
          type="button"
          onClick={() => setActiveMethod('maps')}
          className={`flex items-center justify-center gap-2 py-2 px-3 rounded-xl font-bold transition cursor-pointer ${
            activeMethod === 'maps'
              ? 'bg-white dark:bg-[#1f0d11] text-red-600 dark:text-red-400 shadow-sm'
              : 'text-stone-600 dark:text-slate-400 hover:text-stone-900 dark:hover:text-white'
          }`}
        >
          <Compass className="h-4 w-4" />
          <span>1. Lewat Peta (Geser / Cari / GPS)</span>
        </button>

        <button
          type="button"
          onClick={() => setActiveMethod('gmaps_link')}
          className={`flex items-center justify-center gap-2 py-2 px-3 rounded-xl font-bold transition cursor-pointer ${
            activeMethod === 'gmaps_link'
              ? 'bg-white dark:bg-[#1f0d11] text-red-600 dark:text-red-400 shadow-sm'
              : 'text-stone-600 dark:text-slate-400 hover:text-stone-900 dark:hover:text-white'
          }`}
        >
          <Link2 className="h-4 w-4" />
          <span>2. Lewat Link Google Maps</span>
        </button>
      </div>

      {/* Method 1 View: Search Bar & GPS Button */}
      {activeMethod === 'maps' && (
        <div className="space-y-2">
          <div className="flex gap-2">
            <div className="relative flex-1">
              <Search className="absolute left-3 top-2.5 h-4 w-4 text-stone-400" />
              <input
                type="text"
                placeholder="Cari nama venue, gedung, stadion, atau alamat jalan..."
                value={searchInput}
                onChange={handleSearchInputChange}
                onFocus={() => {
                  if (searchResults.length > 0) setIsDropdownOpen(true);
                }}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') {
                    e.preventDefault();
                    performSearch(searchInput);
                  }
                }}
                className="w-full pl-9 pr-8 py-2.5 text-xs rounded-xl border border-stone-300 dark:border-white/10 bg-white dark:bg-[#1a0a0d] text-stone-900 dark:text-white placeholder:text-stone-400 focus:outline-none focus:ring-2 focus:ring-red-500 shadow-2xs"
              />
              {searchInput && (
                <button
                  type="button"
                  onClick={() => {
                    setSearchInput('');
                    setSearchResults([]);
                    setIsDropdownOpen(false);
                  }}
                  className="absolute right-2.5 top-2.5 text-stone-400 hover:text-stone-600 dark:hover:text-stone-200"
                >
                  <X className="h-4 w-4" />
                </button>
              )}
            </div>

            <button
              type="button"
              onClick={() => performSearch(searchInput)}
              disabled={isSearching}
              className="px-4 py-2.5 rounded-xl bg-red-600 hover:bg-red-700 active:scale-95 text-white font-bold text-xs transition cursor-pointer flex items-center gap-1.5 shrink-0 shadow-sm disabled:opacity-60"
            >
              {isSearching ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Search className="h-3.5 w-3.5" />}
              <span>Cari</span>
            </button>

            {/* "Gunakan Lokasi Saya" GPS Button */}
            <button
              type="button"
              onClick={handleUseCurrentLocation}
              disabled={isLocating}
              className="px-3.5 py-2.5 rounded-xl border border-red-200 dark:border-red-900/50 bg-red-50 dark:bg-red-950/40 text-[11px] font-bold text-red-700 dark:text-red-300 hover:bg-red-100 dark:hover:bg-red-900/60 transition cursor-pointer flex items-center gap-1.5 shrink-0 shadow-2xs disabled:opacity-60"
              title="Gunakan lokasi GPS perangkat saya saat ini"
            >
              {isLocating ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin text-red-600" />
              ) : (
                <LocateFixed className="h-3.5 w-3.5 text-red-600" />
              )}
              <span className="hidden xs:inline">Lokasi Saya</span>
            </button>
          </div>

          {/* Autocomplete Search Results Dropdown */}
          {isDropdownOpen && searchResults.length > 0 && (
            <div className="relative z-40">
              <div className="absolute left-0 right-0 top-0 mt-1 max-h-56 overflow-y-auto rounded-2xl border border-stone-200 dark:border-white/15 bg-white dark:bg-[#1f0d11] p-1.5 shadow-2xl space-y-1">
                <div className="px-2.5 py-1 text-[10px] font-bold text-stone-400 uppercase tracking-wider flex items-center justify-between">
                  <span>Hasil Pencarian ({searchResults.length})</span>
                  <button
                    type="button"
                    onClick={() => setIsDropdownOpen(false)}
                    className="text-stone-400 hover:text-stone-600 dark:hover:text-white"
                  >
                    Tutup
                  </button>
                </div>
                {searchResults.map((item) => (
                  <button
                    key={item.place_id}
                    type="button"
                    onClick={() => handleSelectResult(item)}
                    className="w-full text-left p-2.5 rounded-xl hover:bg-red-50 dark:hover:bg-red-950/40 transition cursor-pointer flex items-start gap-2.5 group"
                  >
                    <div className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-stone-100 dark:bg-white/10 text-stone-600 dark:text-slate-300 group-hover:bg-red-600 group-hover:text-white transition">
                      <Building2 className="h-3.5 w-3.5" />
                    </div>
                    <div className="flex-1 min-w-0">
                      <p className="text-xs font-bold text-stone-900 dark:text-white group-hover:text-red-600 dark:group-hover:text-red-400 truncate">
                        {item.name || item.display_name.split(',')[0]}
                      </p>
                      <p className="text-[11px] text-stone-500 dark:text-slate-400 truncate">
                        {item.display_name}
                      </p>
                    </div>
                  </button>
                ))}
              </div>
            </div>
          )}
        </div>
      )}

      {/* Method 2 View: Dedicated Google Maps Link / URL Parser */}
      {activeMethod === 'gmaps_link' && (
        <div className="rounded-2xl border border-red-200/80 dark:border-red-900/40 bg-red-50/50 dark:bg-red-950/20 p-3.5 space-y-2.5">
          <div className="flex items-center justify-between">
            <label className="block text-xs font-bold text-stone-800 dark:text-slate-200 flex items-center gap-1.5">
              <Globe className="h-3.5 w-3.5 text-red-600" />
              <span>Tempel Tautan Google Maps (Share Link / URL / Sematkan Peta)</span>
            </label>
            <a
              href="https://www.google.com/maps"
              target="_blank"
              rel="noopener noreferrer"
              className="text-[11px] font-bold text-red-600 dark:text-red-400 hover:underline flex items-center gap-1"
            >
              <span>Buka Google Maps</span>
              <ExternalLink className="h-2.5 w-2.5" />
            </a>
          </div>

          <div className="flex gap-2">
            <div className="relative flex-1">
              <Link2 className="absolute left-3 top-2.5 h-4 w-4 text-stone-400" />
              <input
                type="text"
                placeholder="Contoh: https://maps.app.goo.gl/... atau URL lengkap Google Maps atau koordinat"
                value={gmapsLinkInput}
                onChange={(e) => {
                  setGmapsLinkInput(e.target.value);
                  setGmapsLinkError(null);
                }}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') {
                    e.preventDefault();
                    e.stopPropagation();
                    handleApplyGoogleMapsLink();
                  }
                }}
                disabled={isResolvingGmapsLink}
                className="w-full pl-9 pr-3 py-2 text-xs rounded-xl border border-stone-300 dark:border-white/10 bg-white dark:bg-[#1a0a0d] text-stone-900 dark:text-white placeholder:text-stone-400 focus:outline-none focus:ring-2 focus:ring-red-500 shadow-2xs disabled:opacity-60"
              />
            </div>
            <button
              type="button"
              onClick={(e) => {
                e.preventDefault();
                e.stopPropagation();
                handleApplyGoogleMapsLink();
              }}
              disabled={isResolvingGmapsLink}
              className="px-4 py-2 rounded-xl bg-red-600 hover:bg-red-700 active:scale-95 text-white font-bold text-xs transition cursor-pointer flex items-center gap-1.5 shrink-0 shadow-sm disabled:opacity-60"
            >
              {isResolvingGmapsLink ? (
                <>
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  <span>Memproses...</span>
                </>
              ) : (
                <>
                  <Check className="h-3.5 w-3.5" />
                  <span>Terapkan dari Link</span>
                </>
              )}
            </button>
          </div>

          {gmapsLinkError ? (
            <div className="rounded-xl bg-rose-100 dark:bg-rose-950/60 p-2.5 text-[11px] text-rose-800 dark:text-rose-300 flex items-start gap-1.5">
              <Info className="h-3.5 w-3.5 shrink-0 mt-0.5" />
              <p>{gmapsLinkError}</p>
            </div>
          ) : (
            <p className="text-[10px] text-stone-500 dark:text-slate-400">
              💡 Format didukung: Tautan bagikan pendek (<span className="font-mono font-bold">maps.app.goo.gl</span>), tautan browser lengkap (<span className="font-mono font-bold">/@lat,lng</span> atau <span className="font-mono font-bold">/place/</span>), kode sematkan peta (<span className="font-mono font-bold">&lt;iframe...&gt;</span>), format DMS, dan koordinat desimal (<span className="font-mono font-bold">-6.2183, 106.8025</span>).
            </p>
          )}
        </div>
      )}

      {/* Global Status Message */}
      {statusMessage && (
        <p
          className={`text-[11px] font-semibold flex items-center gap-1 px-1 ${
            statusMessage.type === 'success'
              ? 'text-emerald-600 dark:text-emerald-400'
              : 'text-rose-600 dark:text-rose-400'
          }`}
        >
          {statusMessage.type === 'success' ? <Check className="h-3 w-3" /> : <X className="h-3 w-3" />}
          <span>{statusMessage.text}</span>
        </p>
      )}

      {/* Quick Preset Badges (Popular Indonesian Venues) */}
      <div>
        <div className="flex items-center gap-1 text-[10px] font-bold text-stone-500 dark:text-slate-400 uppercase tracking-wider mb-1.5">
          <Sparkles className="h-3 w-3 text-amber-500" />
          <span>Preset Venue Populer Indonesia:</span>
        </div>
        <div className="flex flex-wrap gap-1.5">
          {POPULAR_VENUES.map((preset) => {
            const isSelected =
              Math.abs(currentLat - preset.lat) < 0.003 && Math.abs(currentLng - preset.lng) < 0.003;
            return (
              <button
                key={preset.name}
                type="button"
                onClick={() => flyToLocation(preset.lat, preset.lng, preset.name, preset.city)}
                className={`px-2.5 py-1 rounded-lg text-[10px] font-semibold transition cursor-pointer border ${
                  isSelected
                    ? 'bg-red-600 text-white border-red-600 shadow-xs scale-102'
                    : 'bg-white dark:bg-white/5 text-stone-700 dark:text-slate-300 border-stone-200 dark:border-white/10 hover:border-red-500 hover:bg-stone-50'
                }`}
              >
                {preset.name}
              </button>
            );
          })}
        </div>
      </div>

      {/* Interactive Leaflet Map Container with Gojek/Grab Center Pin */}
      <div className="relative rounded-2xl overflow-hidden border border-stone-300 dark:border-white/15 shadow-inner">
        {/* Leaflet DOM Canvas */}
        <div
          ref={mapContainerRef}
          className="w-full h-64 z-10 cursor-grab active:cursor-grabbing"
          style={{ minHeight: '260px' }}
        />

        {/* Center Pin Indicator Overlay (Grab / Gojek / Google Maps Style) */}
        <div className="pointer-events-none absolute inset-0 flex items-center justify-center z-20">
          <div
            className={`relative flex flex-col items-center transition-all duration-200 ${
              isMapMoving ? '-translate-y-3 scale-110' : 'translate-y-0 scale-100'
            }`}
          >
            {/* Callout Bubble while moving or settled */}
            <div
              className={`absolute -top-7 px-2.5 py-0.5 rounded-full text-[10px] font-bold shadow-md transition-all whitespace-nowrap ${
                isMapMoving
                  ? 'bg-red-600 text-white animate-pulse'
                  : 'bg-black/75 backdrop-blur-md text-white'
              }`}
            >
              {isMapMoving ? 'Lepas untuk menetapkan pin' : 'Lokasi Terpilih'}
            </div>

            {/* Custom Crimson Pin */}
            <div className="flex h-10 w-10 items-center justify-center rounded-full bg-gradient-to-tr from-red-600 to-rose-500 shadow-xl border-2 border-white text-white">
              <MapPin className="h-5 w-5 fill-white" />
            </div>
            {/* Needle Point */}
            <div className="w-1.5 h-2.5 bg-red-600 rounded-b-full"></div>
            {/* Ground Shadow */}
            <div
              className={`w-3.5 h-1.5 bg-black/40 rounded-full transition-all duration-200 blur-[1px] ${
                isMapMoving ? 'scale-50 opacity-20' : 'scale-100 opacity-60'
              }`}
            />
          </div>
        </div>

        {/* Status Indicator Chips (Top Left & Top Right) */}
        <div className="absolute top-2.5 left-2.5 z-20 pointer-events-none flex items-center gap-1.5">
          <span
            className={`px-2.5 py-1 rounded-lg text-[10px] font-bold backdrop-blur-md shadow-md flex items-center gap-1.5 ${
              isMapMoving
                ? 'bg-amber-500 text-white'
                : 'bg-emerald-600 text-white'
            }`}
          >
            <span
              className={`h-2 w-2 rounded-full bg-white ${
                isMapMoving ? 'animate-ping' : ''
              }`}
            />
            <span>{isMapMoving ? 'Menggeser Peta...' : 'Pin Terkunci'}</span>
          </span>
        </div>

        {/* Reverse Geocode Loading Badge */}
        {isReverseGeocoding && (
          <div className="absolute top-2.5 right-2.5 z-20 pointer-events-none">
            <span className="px-2.5 py-1 rounded-lg bg-black/75 text-white text-[10px] font-bold backdrop-blur-md shadow-md flex items-center gap-1.5">
              <Loader2 className="h-3 w-3 animate-spin text-amber-400" />
              <span>Mencari alamat...</span>
            </span>
          </div>
        )}

        {/* Instructions banner at map bottom */}
        <div className="absolute bottom-2 inset-x-2 z-20 pointer-events-none flex justify-center">
          <span className="px-3 py-1 rounded-xl bg-black/60 text-white text-[10px] font-medium backdrop-blur-md shadow-md text-center">
            💡 Geser peta bebas ke segala arah, pin merah akan otomatis menetapkan koordinat di tengah layar.
          </span>
        </div>
      </div>

      {/* Detected Address Preview & Auto-fill Action */}
      {detectedAddress && (
        <div className="rounded-xl border border-stone-200 dark:border-white/10 bg-white dark:bg-stone-900/60 p-2.5 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs">
          <div className="space-y-0.5 flex-1 min-w-0">
            <div className="flex items-center gap-1.5">
              <span className="text-[10px] font-bold uppercase tracking-wider text-stone-400">
                Alamat Terdeteksi:
              </span>
              {detectedCity && (
                <span className="px-1.5 py-0.2 rounded bg-red-100 text-red-800 dark:bg-red-950 dark:text-red-300 text-[10px] font-black">
                  {detectedCity}
                </span>
              )}
            </div>
            <p className="text-stone-700 dark:text-slate-300 truncate font-medium" title={detectedAddress}>
              {detectedAddress}
            </p>
          </div>

          <button
            type="button"
            onClick={() => {
              onChange({
                latitude: currentLat,
                longitude: currentLng,
                city: detectedCity,
                address: detectedAddress,
              });
              setStatusMessage({
                text: 'Alamat & Kota berhasil diselaraskan ke formulir!',
                type: 'success',
              });
              setTimeout(() => setStatusMessage(null), 3000);
            }}
            className="inline-flex items-center justify-center gap-1 px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-[11px] transition cursor-pointer shrink-0 shadow-xs"
          >
            <Check className="h-3 w-3" />
            <span>Gunakan Alamat Ini</span>
          </button>
        </div>
      )}

      {/* Numerical Coordinate Inputs for Exact Fine-Tuning */}
      <div className="grid grid-cols-2 gap-3 pt-1">
        <div>
          <label className="block text-[11px] font-semibold text-stone-600 dark:text-slate-400">
            Latitude GPS
          </label>
          <div className="relative mt-1">
            <input
              type="number"
              step="any"
              value={currentLat}
              onChange={(e) => {
                const val = parseFloat(e.target.value);
                if (!isNaN(val)) {
                  setCurrentLat(val);
                  if (mapInstanceRef.current) mapInstanceRef.current.panTo([val, currentLng]);
                  handleLocationSettled(val, currentLng);
                }
              }}
              className="w-full px-3 py-1.5 text-xs font-mono rounded-xl border border-stone-300 dark:border-white/10 bg-white dark:bg-[#1a0a0d] text-stone-900 dark:text-white font-bold shadow-2xs"
            />
          </div>
        </div>

        <div>
          <label className="block text-[11px] font-semibold text-stone-600 dark:text-slate-400">
            Longitude GPS
          </label>
          <div className="relative mt-1">
            <input
              type="number"
              step="any"
              value={currentLng}
              onChange={(e) => {
                const val = parseFloat(e.target.value);
                if (!isNaN(val)) {
                  setCurrentLng(val);
                  if (mapInstanceRef.current) mapInstanceRef.current.panTo([currentLat, val]);
                  handleLocationSettled(currentLat, val);
                }
              }}
              className="w-full px-3 py-1.5 text-xs font-mono rounded-xl border border-stone-300 dark:border-white/10 bg-white dark:bg-[#1a0a0d] text-stone-900 dark:text-white font-bold shadow-2xs"
            />
          </div>
        </div>
      </div>
    </div>
  );
};

export default VenueLocationPicker;
