import { useState, useMemo, useEffect, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Search, X, Sparkles, Building2, User, MapPin,
  ArrowRight, Star, Calendar, ExternalLink
} from 'lucide-react';
import { useEvents } from '../hooks/useEvents';
import { useOrganizers } from '../hooks/useOrganizers';
import useAuthStore from '../stores/useAuthStore';

interface GlobalSearchModalProps {
  isOpen: boolean;
  onClose: () => void;
}

type FilterCategory = 'ALL' | 'EVENTS' | 'ORGANIZERS' | 'ACCOUNTS' | 'VENUES';

export const GlobalSearchModal = ({ isOpen, onClose }: GlobalSearchModalProps) => {
  const navigate = useNavigate();
  const { user } = useAuthStore();
  const inputRef = useRef<HTMLInputElement>(null);

  const [query, setQuery] = useState('');
  const [selectedFilter, setSelectedFilter] = useState<FilterCategory>('ALL');

  const { data: eventData } = useEvents({ limit: 30 });
  const { data: organizerData } = useOrganizers(1, 20);

  const events = useMemo(() => eventData?.data || [], [eventData]);
  const organizers = useMemo(() => organizerData?.data || [], [organizerData]);

  // Focus input on modal open
  useEffect(() => {
    if (isOpen) {
      setTimeout(() => inputRef.current?.focus(), 50);
    } else {
      setQuery('');
      setSelectedFilter('ALL');
    }
  }, [isOpen]);

  // Handle ESC key to close
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        onClose();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [onClose]);

  // Filtered Events
  const filteredEvents = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return events.slice(0, 4);
    return events.filter(
      (e) =>
        e.title.toLowerCase().includes(q) ||
        (e.description && e.description.toLowerCase().includes(q)) ||
        (e.venue?.name && e.venue.name.toLowerCase().includes(q)) ||
        (e.venue?.address && e.venue.address.toLowerCase().includes(q))
    );
  }, [events, query]);

  // Filtered Organizers (Akun Promotor)
  const filteredOrganizers = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return organizers.slice(0, 3);
    return organizers.filter(
      (o) =>
        o.organizer.companyName.toLowerCase().includes(q) ||
        (o.organizer.description && o.organizer.description.toLowerCase().includes(q)) ||
        (o.organizer.address && o.organizer.address.toLowerCase().includes(q))
    );
  }, [organizers, query]);

  // Filtered User Account (Akun Pengguna)
  const filteredAccounts = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!user) return [];
    const matchesUser =
      !q ||
      user.name.toLowerCase().includes(q) ||
      user.email.toLowerCase().includes(q) ||
      user.role.toLowerCase().includes(q);
    return matchesUser ? [user] : [];
  }, [user, query]);

  // Filtered Venues
  const filteredVenues = useMemo(() => {
    const q = query.trim().toLowerCase();
    const venueMap = new Map<string, { id: string; name: string; address?: string; eventTitle: string }>();

    events.forEach((ev) => {
      if (ev.venue && ev.venue.name) {
        const key = ev.venue.name.toLowerCase();
        if (!venueMap.has(key)) {
          venueMap.set(key, {
            id: ev.venue.id,
            name: ev.venue.name,
            address: ev.venue.address,
            eventTitle: ev.title,
          });
        }
      }
    });

    const venueList = Array.from(venueMap.values());
    if (!q) return venueList.slice(0, 3);
    return venueList.filter(
      (v) =>
        v.name.toLowerCase().includes(q) ||
        (v.address && v.address.toLowerCase().includes(q))
    );
  }, [events, query]);

  const totalResultsCount =
    (selectedFilter === 'ALL' || selectedFilter === 'EVENTS' ? filteredEvents.length : 0) +
    (selectedFilter === 'ALL' || selectedFilter === 'ORGANIZERS' ? filteredOrganizers.length : 0) +
    (selectedFilter === 'ALL' || selectedFilter === 'ACCOUNTS' ? filteredAccounts.length : 0) +
    (selectedFilter === 'ALL' || selectedFilter === 'VENUES' ? filteredVenues.length : 0);

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-start justify-center p-4 pt-16 sm:pt-24 backdrop-blur-md bg-[#140709]/80 animate-in fade-in duration-200">
      <div
        className="w-full max-w-2xl rounded-3xl bg-[#fffdfa] dark:bg-[#1a0a0d] border border-[#ebdcc4] dark:border-[#45141b] shadow-2xl overflow-hidden flex flex-col max-h-[85vh] transition-all"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Search Header Input */}
        <div className="p-4 sm:p-5 border-b border-[#ebdcc4] dark:border-[#45141b] flex items-center gap-3 bg-white/70 dark:bg-[#200c10]/70">
          <Search className="h-5 w-5 text-red-600 dark:text-amber-400 shrink-0" />
          <input
            ref={inputRef}
            type="text"
            placeholder="Cari apapun: nama konser, akun promotor, akun saya, atau venue..."
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            className="flex-1 bg-transparent text-sm sm:text-base font-bold text-[#2c1710] dark:text-[#fff8eb] placeholder:text-[#a88d7b] dark:placeholder:text-[#8c715e] focus:outline-none"
          />
          {query && (
            <button
              type="button"
              onClick={() => setQuery('')}
              className="rounded-xl p-1.5 text-[#a88d7b] hover:bg-[#f7edd9] hover:text-[#2c1710] dark:hover:bg-[#381015] dark:hover:text-white transition"
              title="Hapus pencarian"
            >
              <X className="h-4 w-4" />
            </button>
          )}
          <button
            type="button"
            onClick={onClose}
            className="rounded-2xl border border-[#ebdcc4] dark:border-[#45141b] px-3 py-1.5 text-xs font-black text-[#5a3825] dark:text-[#decbaa] hover:bg-[#f7edd9] dark:hover:bg-[#381015] transition shrink-0"
          >
            Esc
          </button>
        </div>

        {/* Filter Category Chips */}
        <div className="flex items-center gap-1.5 px-4 sm:px-5 py-2.5 overflow-x-auto border-b border-[#ebdcc4]/60 dark:border-[#45141b]/60 bg-[#fffdf8]/50 dark:bg-[#200c10]/40 text-xs shrink-0">
          <button
            type="button"
            onClick={() => setSelectedFilter('ALL')}
            className={`rounded-xl px-3 py-1 font-black transition-all ${
              selectedFilter === 'ALL'
                ? 'bg-gradient-to-r from-red-600 to-amber-500 text-white shadow-xs'
                : 'text-[#7a5c48] hover:bg-[#f7edd9] dark:text-[#decbaa] dark:hover:bg-[#381015]'
            }`}
          >
            Semua
          </button>
          <button
            type="button"
            onClick={() => setSelectedFilter('EVENTS')}
            className={`flex items-center space-x-1 rounded-xl px-3 py-1 font-black transition-all ${
              selectedFilter === 'EVENTS'
                ? 'bg-gradient-to-r from-red-600 to-amber-500 text-white shadow-xs'
                : 'text-[#7a5c48] hover:bg-[#f7edd9] dark:text-[#decbaa] dark:hover:bg-[#381015]'
            }`}
          >
            <Sparkles className="h-3 w-3" />
            <span>Acara Konser ({filteredEvents.length})</span>
          </button>
          <button
            type="button"
            onClick={() => setSelectedFilter('ORGANIZERS')}
            className={`flex items-center space-x-1 rounded-xl px-3 py-1 font-black transition-all ${
              selectedFilter === 'ORGANIZERS'
                ? 'bg-gradient-to-r from-red-600 to-amber-500 text-white shadow-xs'
                : 'text-[#7a5c48] hover:bg-[#f7edd9] dark:text-[#decbaa] dark:hover:bg-[#381015]'
            }`}
          >
            <Building2 className="h-3 w-3" />
            <span>Akun Promotor ({filteredOrganizers.length})</span>
          </button>
          <button
            type="button"
            onClick={() => setSelectedFilter('ACCOUNTS')}
            className={`flex items-center space-x-1 rounded-xl px-3 py-1 font-black transition-all ${
              selectedFilter === 'ACCOUNTS'
                ? 'bg-gradient-to-r from-red-600 to-amber-500 text-white shadow-xs'
                : 'text-[#7a5c48] hover:bg-[#f7edd9] dark:text-[#decbaa] dark:hover:bg-[#381015]'
            }`}
          >
            <User className="h-3 w-3" />
            <span>Akun Saya ({filteredAccounts.length})</span>
          </button>
          <button
            type="button"
            onClick={() => setSelectedFilter('VENUES')}
            className={`flex items-center space-x-1 rounded-xl px-3 py-1 font-black transition-all ${
              selectedFilter === 'VENUES'
                ? 'bg-gradient-to-r from-red-600 to-amber-500 text-white shadow-xs'
                : 'text-[#7a5c48] hover:bg-[#f7edd9] dark:text-[#decbaa] dark:hover:bg-[#381015]'
            }`}
          >
            <MapPin className="h-3 w-3" />
            <span>Venue ({filteredVenues.length})</span>
          </button>
        </div>

        {/* Search Results List */}
        <div className="flex-1 overflow-y-auto p-4 sm:p-5 space-y-6">
          {totalResultsCount === 0 ? (
            <div className="py-12 text-center space-y-2">
              <span className="text-4xl block">🔍</span>
              <p className="text-sm font-black text-[#2c1710] dark:text-[#fff8eb]">
                Tidak ada hasil yang cocok dengan &quot;{query}&quot;
              </p>
              <p className="text-xs text-[#7a5c48] dark:text-[#decbaa]">
                Coba gunakan kata kunci lain seperti nama artis, promotor resmi, atau lokasi acara.
              </p>
            </div>
          ) : (
            <>
              {/* 1. EVENTS SECTION */}
              {(selectedFilter === 'ALL' || selectedFilter === 'EVENTS') && filteredEvents.length > 0 && (
                <div className="space-y-2.5">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-black uppercase tracking-wider text-red-700 dark:text-amber-400 flex items-center space-x-1.5">
                      <Sparkles className="h-3.5 w-3.5" />
                      <span>Event & Konser Musik</span>
                    </span>
                    <button
                      type="button"
                      onClick={() => {
                        navigate('/events');
                        onClose();
                      }}
                      className="text-[11px] font-bold text-[#7a5c48] hover:text-red-600 dark:text-[#decbaa] transition"
                    >
                      Lihat Semua ({events.length}) →
                    </button>
                  </div>
                  <div className="space-y-2">
                    {filteredEvents.slice(0, 4).map((ev) => (
                      <div
                        key={ev.id}
                        onClick={() => {
                          navigate(`/events/${ev.id}`);
                          onClose();
                        }}
                        className="group flex items-center justify-between p-3 rounded-2xl bg-white dark:bg-[#200c10] border border-[#ebdcc4]/80 dark:border-[#45141b]/80 hover:border-red-400 hover:shadow-md transition cursor-pointer"
                      >
                        <div className="flex items-center space-x-3 min-w-0">
                          <div className="h-11 w-11 rounded-xl bg-gradient-to-tr from-red-600 to-amber-500 overflow-hidden shrink-0">
                            {ev.bannerUrl ? (
                              <img src={ev.bannerUrl} alt={ev.title} className="h-full w-full object-cover group-hover:scale-105 transition" />
                            ) : (
                              <div className="flex h-full items-center justify-center text-lg">🎪</div>
                            )}
                          </div>
                          <div className="min-w-0">
                            <h4 className="text-xs sm:text-sm font-black text-[#2c1710] dark:text-[#fff8eb] truncate group-hover:text-red-600 transition">
                              {ev.title}
                            </h4>
                            <div className="flex items-center space-x-2 text-[10px] sm:text-[11px] text-[#7a5c48] dark:text-[#decbaa] truncate mt-0.5">
                              {ev.venue && (
                                <span className="flex items-center space-x-0.5 truncate">
                                  <MapPin className="h-2.5 w-2.5 text-rose-500 shrink-0" />
                                  <span className="truncate">{ev.venue.name}</span>
                                </span>
                              )}
                              <span>•</span>
                              <span className="flex items-center space-x-0.5">
                                <Calendar className="h-2.5 w-2.5 text-indigo-500 shrink-0" />
                                <span>{new Date(ev.startAt).toLocaleDateString('id-ID', { day: 'numeric', month: 'short' })}</span>
                              </span>
                            </div>
                          </div>
                        </div>

                        <div className="flex items-center space-x-2 shrink-0 ml-2">
                          <span className="rounded-full bg-red-50 text-red-700 dark:bg-red-950/60 dark:text-red-300 px-2.5 py-0.5 text-[10px] font-black uppercase">
                            Detail
                          </span>
                          <ArrowRight className="h-4 w-4 text-[#a88d7b] group-hover:translate-x-0.5 group-hover:text-red-600 transition" />
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* 2. ORGANIZERS SECTION (Akun Promotor) */}
              {(selectedFilter === 'ALL' || selectedFilter === 'ORGANIZERS') && filteredOrganizers.length > 0 && (
                <div className="space-y-2.5">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-black uppercase tracking-wider text-red-700 dark:text-amber-400 flex items-center space-x-1.5">
                      <Building2 className="h-3.5 w-3.5" />
                      <span>Akun Promotor / Penyelenggara Resmi</span>
                    </span>
                  </div>
                  <div className="space-y-2">
                    {filteredOrganizers.slice(0, 3).map(({ organizer, averageRating, totalRatings, totalEvents }) => (
                      <div
                        key={organizer.id}
                        onClick={() => {
                          navigate(`/organizers/${organizer.id}`);
                          onClose();
                        }}
                        className="group flex items-center justify-between p-3 rounded-2xl bg-white dark:bg-[#200c10] border border-[#ebdcc4]/80 dark:border-[#45141b]/80 hover:border-red-400 hover:shadow-md transition cursor-pointer"
                      >
                        <div className="flex items-center space-x-3 min-w-0">
                          <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-gradient-to-tr from-purple-600 via-indigo-600 to-amber-500 text-white font-black text-sm shrink-0 overflow-hidden">
                            {organizer.logoUrl ? (
                              <img src={organizer.logoUrl} alt={organizer.companyName} className="h-full w-full object-cover" />
                            ) : (
                              <span>{organizer.companyName.charAt(0)}</span>
                            )}
                          </div>
                          <div className="min-w-0">
                            <h4 className="text-xs sm:text-sm font-black text-[#2c1710] dark:text-[#fff8eb] truncate group-hover:text-red-600 transition">
                              {organizer.companyName}
                            </h4>
                            <div className="flex items-center space-x-2 text-[10px] sm:text-[11px] text-[#7a5c48] dark:text-[#decbaa] truncate mt-0.5">
                              <span className="flex items-center space-x-1 text-amber-600 dark:text-amber-400 font-bold">
                                <Star className="h-3 w-3 fill-amber-400 text-amber-400" />
                                <span>{averageRating ? averageRating.toFixed(1) : '4.9'} ({totalRatings || 0} ulasan)</span>
                              </span>
                              <span>•</span>
                              <span>{totalEvents || 0} Acara</span>
                            </div>
                          </div>
                        </div>

                        <div className="flex items-center space-x-2 shrink-0 ml-2">
                          <span className="rounded-full bg-purple-50 text-purple-700 dark:bg-purple-950/60 dark:text-purple-300 px-2.5 py-0.5 text-[10px] font-black uppercase">
                            Profil Promotor
                          </span>
                          <ExternalLink className="h-4 w-4 text-[#a88d7b] group-hover:text-purple-600 transition" />
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* 3. USER ACCOUNT SECTION (Akun Saya) */}
              {(selectedFilter === 'ALL' || selectedFilter === 'ACCOUNTS') && filteredAccounts.length > 0 && (
                <div className="space-y-2.5">
                  <span className="text-xs font-black uppercase tracking-wider text-red-700 dark:text-amber-400 flex items-center space-x-1.5">
                    <User className="h-3.5 w-3.5" />
                    <span>Akun Pengguna Terdaftar</span>
                  </span>
                  <div className="space-y-2">
                    {filteredAccounts.map((acc) => (
                      <div
                        key={acc.id}
                        onClick={() => {
                          if (acc.role === 'ORGANIZER') navigate('/organizer');
                          else if (acc.role === 'VENDOR') navigate('/vendor');
                          else if (acc.role === 'GATE_STAFF') navigate('/gate');
                          else if (acc.role === 'SUPER_ADMIN') navigate('/admin');
                          else navigate('/tickets');
                          onClose();
                        }}
                        className="group flex items-center justify-between p-3 rounded-2xl bg-amber-50/70 dark:bg-amber-950/30 border border-amber-200/80 dark:border-amber-900/60 hover:shadow-md transition cursor-pointer"
                      >
                        <div className="flex items-center space-x-3 min-w-0">
                          <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-gradient-to-tr from-red-600 via-rose-600 to-amber-500 text-white font-black text-sm shrink-0">
                            {acc.name ? acc.name.charAt(0).toUpperCase() : 'U'}
                          </div>
                          <div className="min-w-0">
                            <h4 className="text-xs sm:text-sm font-black text-[#2c1710] dark:text-[#fff8eb] truncate">
                              {acc.name} <span className="text-[10px] font-normal text-slate-500">(Akun Anda)</span>
                            </h4>
                            <p className="text-[10px] sm:text-[11px] text-[#7a5c48] dark:text-[#decbaa] truncate mt-0.5">
                              {acc.email} • Role: <strong>{acc.role}</strong>
                            </p>
                          </div>
                        </div>

                        <div className="flex items-center space-x-2 shrink-0 ml-2">
                          <span className="rounded-full bg-amber-200 text-amber-950 px-2.5 py-0.5 text-[10px] font-black uppercase">
                            Buka Akun
                          </span>
                          <ArrowRight className="h-4 w-4 text-amber-700 group-hover:translate-x-0.5 transition" />
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* 4. VENUES SECTION */}
              {(selectedFilter === 'ALL' || selectedFilter === 'VENUES') && filteredVenues.length > 0 && (
                <div className="space-y-2.5">
                  <span className="text-xs font-black uppercase tracking-wider text-red-700 dark:text-amber-400 flex items-center space-x-1.5">
                    <MapPin className="h-3.5 w-3.5" />
                    <span>Arena & Lokasi Venue Konser</span>
                  </span>
                  <div className="space-y-2">
                    {filteredVenues.map((v) => (
                      <div
                        key={v.id}
                        onClick={() => {
                          navigate('/events');
                          onClose();
                        }}
                        className="group flex items-center justify-between p-3 rounded-2xl bg-white dark:bg-[#200c10] border border-[#ebdcc4]/80 dark:border-[#45141b]/80 hover:border-red-400 hover:shadow-md transition cursor-pointer"
                      >
                        <div className="flex items-center space-x-3 min-w-0">
                          <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-rose-100 text-rose-700 dark:bg-rose-950/60 dark:text-rose-400 text-lg shrink-0">
                            📍
                          </div>
                          <div className="min-w-0">
                            <h4 className="text-xs sm:text-sm font-black text-[#2c1710] dark:text-[#fff8eb] truncate group-hover:text-red-600 transition">
                              {v.name}
                            </h4>
                            <p className="text-[10px] sm:text-[11px] text-[#7a5c48] dark:text-[#decbaa] truncate mt-0.5">
                              {v.address || 'Area Konser Terverifikasi'} • Event: {v.eventTitle}
                            </p>
                          </div>
                        </div>

                        <div className="flex items-center space-x-2 shrink-0 ml-2">
                          <span className="rounded-full bg-rose-50 text-rose-700 dark:bg-rose-950/60 dark:text-rose-300 px-2.5 py-0.5 text-[10px] font-black uppercase">
                            Jelajahi
                          </span>
                          <ArrowRight className="h-4 w-4 text-[#a88d7b] group-hover:translate-x-0.5 transition" />
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </>
          )}
        </div>

        {/* Footer Quick Hints */}
        <div className="p-3 sm:p-4 border-t border-[#ebdcc4] dark:border-[#45141b] bg-[#fffdf8] dark:bg-[#200c10] flex items-center justify-between text-[11px] text-[#7a5c48] dark:text-[#decbaa]">
          <div className="flex items-center space-x-2">
            <span>Tekan <kbd className="px-1.5 py-0.5 rounded-md bg-white dark:bg-[#200c10] border border-[#ebdcc4] dark:border-[#45141b] font-mono text-[10px]">Esc</kbd> untuk menutup</span>
          </div>
          <span className="font-bold">RamaiKan Omnisearch</span>
        </div>
      </div>
    </div>
  );
};

export default GlobalSearchModal;
