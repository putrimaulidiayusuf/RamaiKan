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
} from 'lucide-react';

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
  { name: 'Gelora Bung Tomo (GBT)', city: 'Surabaya', lat: -7.2281, lng: 107.5317 },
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

  // Search & Geocoding States
  const [searchInput, setSearchInput] = useState<string>('');
  const [searchResults, setSearchResults] = useState<SearchResultItem[]>([]);
  const [isSearching, setIsSearching] = useState<boolean>(false);
  const [isLocating, setIsLocating] = useState<boolean>(false);
  const [isReverseGeocoding, setIsReverseGeocoding] = useState<boolean>(false);
  const [detectedAddress, setDetectedAddress] = useState<string>(defaultAddress || '');
  const [detectedCity, setDetectedCity] = useState<string>(defaultCity || '');
  const [statusMessage, setStatusMessage] = useState<{ text: string; type: 'success' | 'error' } | null>(null);
  const [isDropdownOpen, setIsDropdownOpen] = useState<boolean>(false);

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

      // Reverse geocode debounced (300ms) after panning stops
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

  // Parse Google Maps URL or raw coordinates
  const parseGoogleMapsOrCoords = (rawText: string): { lat: number; lng: number } | null => {
    const raw = rawText.trim();
    if (!raw) return null;

    // Pattern 1: Raw coordinates like "-6.2183, 106.8025"
    const coordMatch = raw.match(/(-?\d+\.\d+)\s*,\s*(-?\d+\.\d+)/);
    if (coordMatch) {
      return { lat: parseFloat(coordMatch[1]), lng: parseFloat(coordMatch[2]) };
    }

    // Pattern 2: Google Maps @lat,lng
    const atMatch = raw.match(/@(-?\d+\.\d+),(-?\d+\.\d+)/);
    if (atMatch) {
      return { lat: parseFloat(atMatch[1]), lng: parseFloat(atMatch[2]) };
    }

    // Pattern 3: Google Maps ?q=lat,lng or &query=lat,lng
    const qMatch = raw.match(/[?&](?:q|query|ll)=(-?\d+\.\d+),(-?\d+\.\d+)/);
    if (qMatch) {
      return { lat: parseFloat(qMatch[1]), lng: parseFloat(qMatch[2]) };
    }

    // Pattern 4: Place URL with !3dlat!4dlng
    const dMatch = raw.match(/!3d(-?\d+\.\d+)!4d(-?\d+\.\d+)/);
    if (dMatch) {
      return { lat: parseFloat(dMatch[1]), lng: parseFloat(dMatch[2]) };
    }

    return null;
  };

  // Perform search query (Nominatim or Google Maps URL / coordinates)
  const performSearch = (query: string) => {
    const trimmed = query.trim();
    if (!trimmed) {
      setSearchResults([]);
      setIsDropdownOpen(false);
      return;
    }

    // 1. Check if user pasted a Google Maps URL or raw coordinates
    const parsedCoords = parseGoogleMapsOrCoords(trimmed);
    if (parsedCoords) {
      flyToLocation(parsedCoords.lat, parsedCoords.lng);
      setStatusMessage({
        text: `Koordinat terdeteksi: (${parsedCoords.lat.toFixed(5)}, ${parsedCoords.lng.toFixed(5)})`,
        type: 'success',
      });
      setIsDropdownOpen(false);
      setTimeout(() => setStatusMessage(null), 4000);
      return;
    }

    // 2. Query Nominatim Place Search API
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
            text: `Lokasi "${trimmed}" tidak ditemukan. Coba gunakan nama gedung, jalan, atau koordinat.`,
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

  // Fly to specific location
  const flyToLocation = (lat: number, lng: number, addressHint?: string, cityHint?: string) => {
    if (mapInstanceRef.current) {
      mapInstanceRef.current.flyTo([lat, lng], 16, { duration: 1.2 });
    }
    setCurrentLat(lat);
    setCurrentLng(lng);
    if (addressHint) setDetectedAddress(addressHint);
    if (cityHint) setDetectedCity(cityHint);
    handleLocationSettled(lat, lng);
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
    <div className="space-y-3 rounded-2xl border border-stone-200 dark:border-white/10 bg-stone-50/70 dark:bg-black/20 p-4">
      {/* Header Bar: Actions & Instructions */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
        <div className="flex items-center gap-2">
          <div className="flex h-8 w-8 items-center justify-center rounded-xl bg-gradient-to-br from-red-500 to-rose-600 text-white shadow-sm">
            <Compass className="h-4.5 w-4.5" />
          </div>
          <div>
            <h4 className="text-xs font-black text-stone-900 dark:text-white uppercase tracking-wider flex items-center gap-1.5">
              <span>Peta Interaktif & Pencari Lokasi Venue</span>
              <span className="text-[10px] px-1.5 py-0.5 rounded bg-emerald-100 text-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-300 font-bold">
                Leaflet + GPS + OSM
              </span>
            </h4>
            <p className="text-[11px] text-stone-500 dark:text-slate-400">
              Geser peta ke titik lokasi atau cari alamat/nama gedung secara instan.
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          {/* "Gunakan Lokasi Saya" GPS Button */}
          <button
            type="button"
            onClick={handleUseCurrentLocation}
            disabled={isLocating}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-red-200 dark:border-red-900/50 bg-red-50 dark:bg-red-950/40 text-[11px] font-bold text-red-700 dark:text-red-300 hover:bg-red-100 dark:hover:bg-red-900/60 transition cursor-pointer shadow-2xs disabled:opacity-60"
            title="Deteksi lokasi fisik perangkat Anda saat ini menggunakan GPS"
          >
            {isLocating ? (
              <Loader2 className="h-3.5 w-3.5 animate-spin text-red-600" />
            ) : (
              <LocateFixed className="h-3.5 w-3.5 text-red-600" />
            )}
            <span>{isLocating ? 'Mencari GPS...' : 'Lokasi Saya'}</span>
          </button>

          {/* External Google Maps Link */}
          <a
            href={googleMapsUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-stone-300 dark:border-white/15 bg-white dark:bg-white/5 text-[11px] font-bold text-stone-700 dark:text-slate-200 hover:bg-stone-100 dark:hover:bg-white/10 transition shadow-2xs"
            title="Buka titik koordinat saat ini di Google Maps"
          >
            <ExternalLink className="h-3 w-3 text-red-500" />
            <span className="hidden xs:inline">Buka di</span>
            <span>Google Maps</span>
          </a>
        </div>
      </div>

      {/* Unified Search Bar: Place Search / Google Maps URL / Coordinates */}
      <div className="relative">
        <div className="flex gap-2">
          <div className="relative flex-1">
            <Search className="absolute left-3 top-2.5 h-4 w-4 text-stone-400" />
            <input
              type="text"
              placeholder="Ketik nama venue, gedung, jalan, atau paste link Google Maps..."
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
              className="w-full pl-9 pr-8 py-2 text-xs rounded-xl border border-stone-300 dark:border-white/10 bg-white dark:bg-[#1a0a0d] text-stone-900 dark:text-white placeholder:text-stone-400 focus:outline-none focus:ring-2 focus:ring-red-500 shadow-2xs"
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
                <X className="h-3.5 w-3.5" />
              </button>
            )}
          </div>
          <button
            type="button"
            onClick={() => performSearch(searchInput)}
            disabled={isSearching}
            className="px-4 py-2 rounded-xl bg-red-600 hover:bg-red-700 active:scale-95 text-white font-bold text-xs transition cursor-pointer flex items-center gap-1.5 shrink-0 shadow-sm disabled:opacity-60"
          >
            {isSearching ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Search className="h-3.5 w-3.5" />}
            <span>Cari</span>
          </button>
        </div>

        {/* Autocomplete Search Results Dropdown */}
        {isDropdownOpen && searchResults.length > 0 && (
          <div className="absolute left-0 right-0 top-full mt-1.5 z-40 max-h-56 overflow-y-auto rounded-2xl border border-stone-200 dark:border-white/15 bg-white dark:bg-[#1f0d11] p-1.5 shadow-2xl space-y-1">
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
        )}

        {statusMessage && (
          <p
            className={`text-[11px] font-semibold mt-1.5 flex items-center gap-1 ${
              statusMessage.type === 'success'
                ? 'text-emerald-600 dark:text-emerald-400'
                : 'text-rose-600 dark:text-rose-400'
            }`}
          >
            {statusMessage.type === 'success' ? <Check className="h-3 w-3" /> : <X className="h-3 w-3" />}
            <span>{statusMessage.text}</span>
          </p>
        )}
      </div>

      {/* Quick Preset Badges (Popular Indonesian Venues) */}
      <div>
        <div className="flex items-center gap-1 text-[10px] font-bold text-stone-500 dark:text-slate-400 uppercase tracking-wider mb-1.5">
          <Sparkles className="h-3 w-3 text-amber-500" />
          <span>Venue Populer Indonesia (Sekali Klik):</span>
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
