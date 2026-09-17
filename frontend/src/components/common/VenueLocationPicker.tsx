import React, { useEffect, useRef, useState, useCallback } from 'react';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import { Navigation, ExternalLink, Search, Sparkles, Compass, Crosshair } from 'lucide-react';

// Fix Vite leaflet default icon marker assets
delete (L.Icon.Default.prototype as any)._getIconUrl;
L.Icon.Default.mergeOptions({
  iconRetinaUrl: 'https://unpkg.com/leaflet@1.9.4/dist/images/marker-icon-2x.png',
  iconUrl: 'https://unpkg.com/leaflet@1.9.4/dist/images/marker-icon.png',
  shadowUrl: 'https://unpkg.com/leaflet@1.9.4/dist/images/marker-shadow.png',
});

// Custom Crimson Pin for RamaiKan
const customPinIcon = L.divIcon({
  className: 'custom-venue-marker',
  html: `
    <div style="
      display: flex;
      align-items: center;
      justify-content: center;
      width: 38px;
      height: 38px;
      border-radius: 50% 50% 50% 0;
      background: linear-gradient(135deg, #EC5B13, #DC2626);
      transform: rotate(-45deg);
      box-shadow: 0 4px 14px rgba(220, 38, 38, 0.45);
      border: 2px solid #ffffff;
      cursor: pointer;
    ">
      <div style="
        width: 14px;
        height: 14px;
        border-radius: 50%;
        background: #ffffff;
        transform: rotate(45deg);
      "></div>
    </div>
  `,
  iconSize: [38, 38],
  iconAnchor: [19, 38],
  popupAnchor: [0, -38],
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
  const markerRef = useRef<L.Marker | null>(null);

  // Default Jakarta Monas coordinates if none provided
  const initialLat = latitude && !isNaN(latitude) ? latitude : -6.2088;
  const initialLng = longitude && !isNaN(longitude) ? longitude : 106.8456;

  const [currentLat, setCurrentLat] = useState<number>(initialLat);
  const [currentLng, setCurrentLng] = useState<number>(initialLng);
  const [gmapsInput, setGmapsInput] = useState<string>('');
  const [parseMsg, setParseMsg] = useState<{ text: string; type: 'success' | 'error' } | null>(null);
  const [isGeocoding, setIsGeocoding] = useState<boolean>(false);

  // Sync external props changes
  useEffect(() => {
    if (latitude && !isNaN(latitude) && longitude && !isNaN(longitude)) {
      if (latitude !== currentLat || longitude !== currentLng) {
        setCurrentLat(latitude);
        setCurrentLng(longitude);
        if (mapInstanceRef.current && markerRef.current) {
          const latLng = L.latLng(latitude, longitude);
          markerRef.current.setLatLng(latLng);
          mapInstanceRef.current.panTo(latLng);
        }
      }
    }
  }, [latitude, longitude]);

  // Set position helper
  const updatePosition = useCallback((lat: number, lng: number, updateAddressHint = false) => {
    setCurrentLat(lat);
    setCurrentLng(lng);

    if (markerRef.current) {
      markerRef.current.setLatLng([lat, lng]);
    }
    if (mapInstanceRef.current) {
      mapInstanceRef.current.panTo([lat, lng]);
    }

    if (updateAddressHint) {
      // Try reverse geocoding via OpenStreetMap Nominatim (free, debounced)
      setIsGeocoding(true);
      fetch(`https://nominatim.openstreetmap.org/reverse?format=json&lat=${lat}&lon=${lng}&zoom=18&addressdetails=1`)
        .then((res) => res.json())
        .then((data) => {
          setIsGeocoding(false);
          const city = data?.address?.city || data?.address?.county || data?.address?.state || defaultCity;
          const address = data?.display_name || defaultAddress;
          onChange({ latitude: lat, longitude: lng, city, address });
        })
        .catch(() => {
          setIsGeocoding(false);
          onChange({ latitude: lat, longitude: lng });
        });
    } else {
      onChange({ latitude: lat, longitude: lng });
    }
  }, [defaultCity, defaultAddress, onChange]);

  // Initialize Leaflet Map
  useEffect(() => {
    if (!mapContainerRef.current) return;

    if (!mapInstanceRef.current) {
      const map = L.map(mapContainerRef.current, {
        center: [currentLat, currentLng],
        zoom: 14,
        zoomControl: true,
      });

      // Standard OpenStreetMap tiles (free, crisp, responsive)
      L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
        attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors',
        maxZoom: 19,
      }).addTo(map);

      // Add draggable Marker
      const marker = L.marker([currentLat, currentLng], {
        icon: customPinIcon,
        draggable: true,
      }).addTo(map);

      marker.bindPopup(`
        <div style="font-family: sans-serif; font-size: 11px; font-weight: bold; color: #1c1917;">
          📍 Lokasi Venue Terpilih<br/>
          <span style="font-weight: normal; color: #57534e;">Lat: ${currentLat.toFixed(5)}, Lng: ${currentLng.toFixed(5)}</span>
        </div>
      `);

      // Drag event
      marker.on('dragend', () => {
        const position = marker.getLatLng();
        updatePosition(position.lat, position.lng, true);
      });

      // Map Click event
      map.on('click', (e: L.LeafletMouseEvent) => {
        updatePosition(e.latlng.lat, e.latlng.lng, true);
      });

      mapInstanceRef.current = map;
      markerRef.current = marker;

      // Ensure map dimensions re-calculated after modal mount
      setTimeout(() => {
        map.invalidateSize();
      }, 350);
    }

    return () => {
      if (mapInstanceRef.current) {
        mapInstanceRef.current.remove();
        mapInstanceRef.current = null;
        markerRef.current = null;
      }
    };
  }, []);

  // Parse Google Maps URL or raw coordinates
  const handleParseGoogleMapsUrl = (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    const raw = gmapsInput.trim();
    if (!raw) return;

    let lat: number | null = null;
    let lng: number | null = null;

    // Pattern 1: Raw coordinates like "-6.2183, 106.8025" or "-6.2183,106.8025"
    const coordMatch = raw.match(/(-?\d+\.\d+)\s*,\s*(-?\d+\.\d+)/);
    if (coordMatch) {
      lat = parseFloat(coordMatch[1]);
      lng = parseFloat(coordMatch[2]);
    }

    // Pattern 2: Google Maps @lat,lng e.g. /@ -6.2183387,106.8018375,17z
    if (!lat || !lng) {
      const atMatch = raw.match(/@(-?\d+\.\d+),(-?\d+\.\d+)/);
      if (atMatch) {
        lat = parseFloat(atMatch[1]);
        lng = parseFloat(atMatch[2]);
      }
    }

    // Pattern 3: Google Maps ?q=lat,lng or &query=lat,lng or ll=lat,lng
    if (!lat || !lng) {
      const qMatch = raw.match(/[?&](?:q|query|ll)=(-?\d+\.\d+),(-?\d+\.\d+)/);
      if (qMatch) {
        lat = parseFloat(qMatch[1]);
        lng = parseFloat(qMatch[2]);
      }
    }

    // Pattern 4: Place URL with !3dlat!4dlng
    if (!lat || !lng) {
      const dMatch = raw.match(/!3d(-?\d+\.\d+)!4d(-?\d+\.\d+)/);
      if (dMatch) {
        lat = parseFloat(dMatch[1]);
        lng = parseFloat(dMatch[2]);
      }
    }

    if (lat !== null && lng !== null && !isNaN(lat) && !isNaN(lng)) {
      updatePosition(lat, lng, true);
      setParseMsg({
        text: `Koordinat berhasil diekstrak: (${lat.toFixed(5)}, ${lng.toFixed(5)})`,
        type: 'success',
      });
      setTimeout(() => setParseMsg(null), 4000);
    } else {
      setParseMsg({
        text: 'Format tautan Google Maps tidak dikenali. Pastikan tautan memuat koordinat atau gunakan format: -6.2183, 106.8025',
        type: 'error',
      });
      setTimeout(() => setParseMsg(null), 5000);
    }
  };

  // Google Maps preview URL
  const googleMapsUrl = `https://www.google.com/maps?q=${currentLat},${currentLng}`;

  return (
    <div className="space-y-3 rounded-2xl border border-stone-200 dark:border-white/10 bg-stone-50/50 dark:bg-black/20 p-4">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <div className="flex h-7 w-7 items-center justify-center rounded-lg bg-red-600 text-white shadow-xs">
            <Compass className="h-4 w-4" />
          </div>
          <div>
            <h4 className="text-xs font-black text-stone-900 dark:text-white uppercase tracking-wider flex items-center gap-1.5">
              <span>Peta Interaktif & Koordinat GPS Venue</span>
              <span className="text-[10px] px-1.5 py-0.5 rounded bg-emerald-100 text-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-300">
                Leaflet + Google Maps
              </span>
            </h4>
            <p className="text-[11px] text-stone-500 dark:text-slate-400">
              Klik pada peta atau geser pin merah untuk menetapkan posisi presisi venue.
            </p>
          </div>
        </div>

        <a
          href={googleMapsUrl}
          target="_blank"
          rel="noopener noreferrer"
          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-stone-300 dark:border-white/15 bg-white dark:bg-white/5 text-[11px] font-bold text-stone-700 dark:text-slate-200 hover:bg-stone-100 dark:hover:bg-white/10 transition"
        >
          <ExternalLink className="h-3 w-3 text-red-500" />
          <span>Buka di Google Maps</span>
        </a>
      </div>

      {/* Google Maps URL Parser Input */}
      <div className="space-y-1.5">
        <label className="block text-[11px] font-bold text-stone-700 dark:text-slate-300">
          Tempel Tautan Google Maps / Koordinat (Opsional)
        </label>
        <div className="flex gap-2">
          <div className="relative flex-1">
            <Search className="absolute left-3 top-2.5 h-3.5 w-3.5 text-stone-400" />
            <input
              type="text"
              placeholder="Contoh: https://maps.app.goo.gl/... atau -6.2183, 106.8025"
              value={gmapsInput}
              onChange={(e) => setGmapsInput(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter') {
                  e.preventDefault();
                  handleParseGoogleMapsUrl();
                }
              }}
              className="w-full pl-8.5 pr-3 py-2 text-xs rounded-xl border border-stone-300 dark:border-white/10 bg-white dark:bg-[#1a0a0d] text-stone-900 dark:text-white placeholder:text-stone-400 focus:outline-none focus:ring-1 focus:ring-red-500"
            />
          </div>
          <button
            type="button"
            onClick={() => handleParseGoogleMapsUrl()}
            className="px-3 py-2 rounded-xl bg-red-600 hover:bg-red-700 active:scale-95 text-white font-bold text-xs transition cursor-pointer flex items-center gap-1.5 shrink-0"
          >
            <Navigation className="h-3.5 w-3.5" />
            <span>Terapkan Pin</span>
          </button>
        </div>

        {parseMsg && (
          <p className={`text-[11px] font-medium mt-1 ${parseMsg.type === 'success' ? 'text-emerald-600 dark:text-emerald-400' : 'text-rose-600 dark:text-rose-400'}`}>
            {parseMsg.text}
          </p>
        )}
      </div>

      {/* Quick Preset Badges */}
      <div>
        <div className="flex items-center gap-1 text-[10px] font-bold text-stone-500 dark:text-slate-400 uppercase tracking-wider mb-1.5">
          <Sparkles className="h-3 w-3 text-amber-500" />
          <span>Lokasi Populer Indonesia:</span>
        </div>
        <div className="flex flex-wrap gap-1.5">
          {POPULAR_VENUES.map((preset) => {
            const isSelected = Math.abs(currentLat - preset.lat) < 0.005 && Math.abs(currentLng - preset.lng) < 0.005;
            return (
              <button
                key={preset.name}
                type="button"
                onClick={() => updatePosition(preset.lat, preset.lng, true)}
                className={`px-2.5 py-1 rounded-lg text-[10px] font-semibold transition cursor-pointer border ${
                  isSelected
                    ? 'bg-red-600 text-white border-red-600 shadow-xs'
                    : 'bg-white dark:bg-white/5 text-stone-700 dark:text-slate-300 border-stone-200 dark:border-white/10 hover:border-red-500'
                }`}
              >
                {preset.name}
              </button>
            );
          })}
        </div>
      </div>

      {/* Interactive Leaflet Map Container */}
      <div className="relative rounded-2xl overflow-hidden border border-stone-300 dark:border-white/15 shadow-sm">
        <div
          ref={mapContainerRef}
          className="w-full h-56 z-10"
          style={{ minHeight: '220px' }}
        />

        {/* Map Center Reticle Overlay Helper */}
        <div className="absolute top-2 right-2 z-20 pointer-events-none">
          <span className="px-2 py-1 rounded-md bg-black/70 text-white text-[9px] font-mono backdrop-blur-md">
            OSM Tile Map
          </span>
        </div>

        {isGeocoding && (
          <div className="absolute inset-0 bg-black/30 backdrop-blur-xs flex items-center justify-center z-30 pointer-events-none">
            <span className="px-3 py-1.5 rounded-xl bg-white dark:bg-stone-900 text-xs font-bold text-stone-800 dark:text-white shadow-lg flex items-center gap-2">
              <Crosshair className="h-3.5 w-3.5 text-red-600 animate-spin" />
              Menyesuaikan alamat dari peta...
            </span>
          </div>
        )}
      </div>

      {/* Numerical Coordinates Display & Direct Adjustments */}
      <div className="grid grid-cols-2 gap-3 pt-1">
        <div>
          <label className="block text-[11px] font-semibold text-stone-600 dark:text-slate-400">
            Latitude (Garis Lintang)
          </label>
          <div className="relative mt-1">
            <input
              type="number"
              step="any"
              value={currentLat}
              onChange={(e) => {
                const val = parseFloat(e.target.value);
                if (!isNaN(val)) updatePosition(val, currentLng);
              }}
              className="w-full px-3 py-1.5 text-xs font-mono rounded-xl border border-stone-300 dark:border-white/10 bg-white dark:bg-[#1a0a0d] text-stone-900 dark:text-white font-bold"
            />
          </div>
        </div>

        <div>
          <label className="block text-[11px] font-semibold text-stone-600 dark:text-slate-400">
            Longitude (Garis Bujur)
          </label>
          <div className="relative mt-1">
            <input
              type="number"
              step="any"
              value={currentLng}
              onChange={(e) => {
                const val = parseFloat(e.target.value);
                if (!isNaN(val)) updatePosition(currentLat, val);
              }}
              className="w-full px-3 py-1.5 text-xs font-mono rounded-xl border border-stone-300 dark:border-white/10 bg-white dark:bg-[#1a0a0d] text-stone-900 dark:text-white font-bold"
            />
          </div>
        </div>
      </div>
    </div>
  );
};

export default VenueLocationPicker;
