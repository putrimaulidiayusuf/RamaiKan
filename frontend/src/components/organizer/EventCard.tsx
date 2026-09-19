// EventCard component for premium event UI
import React from 'react';
import type { Event } from '../../types/event';

interface EventCardProps {
  event: Event;
  isSelected: boolean;
  onSelect: () => void;
  onEdit: (event: Event) => void;
  onPromote: (event: Event) => void;
  onVerify: (event: Event) => void;
  onPublish?: (event: Event) => void;
  onComplete: (event: Event) => void;
  onCancel: (event: Event) => void;
  onDelete?: (event: Event) => void;
}

export const EventCard: React.FC<EventCardProps> = ({
  event,
  isSelected,
  onSelect,
  onEdit,
  onPromote,
  onVerify,
  onPublish,
  onComplete,
  onCancel,
  onDelete,
}) => {
  const placeholder = 'https://via.placeholder.com/400x200?text=No+Banner';
  const bannerUrl = event.bannerUrl || placeholder;
  const venueName = event.venue?.name ?? 'Venue Belum Dipilih';
  const venueLocation = event.venue?.city ?? '-';

  const statusBadge = () => {
    let bg = 'bg-[#f7edd9] text-[#5a3825] dark:bg-[#200c10] dark:text-[#decbaa] border border-[#ebdcc4] dark:border-[#381015]';
    let label: string = event.status;
    if (event.status === 'PUBLISHED') {
      bg = event.isVerified
        ? 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300 border border-emerald-300/40'
        : 'bg-amber-100 text-amber-900 dark:bg-amber-950 dark:text-amber-300 border border-amber-400';
      label = event.isVerified
        ? '🛡️ Terverifikasi'
        : (event.verificationStatus === 'PENDING' ? '⏳ Menunggu ACC' : '⚡ Belum Verifikasi');
    } else if (event.status === 'PENDING_REVIEW') {
      bg = 'bg-amber-100 text-amber-900 border border-amber-400 dark:bg-amber-950 dark:text-amber-300';
      label = '⏳ Review Pending';
    } else if (event.status === 'DRAFT') {
      bg = 'bg-[#f7edd9] text-[#5a3825] dark:bg-[#200c10] dark:text-[#decbaa] border border-[#ebdcc4] dark:border-[#381015]';
      label = '💾 DRAFT';
    } else if (event.status === 'CANCELLED') {
      bg = 'bg-red-100 text-red-800 dark:bg-red-950 dark:text-red-300 border border-red-300/40';
    } else if (event.status === 'COMPLETED') {
      bg = 'bg-blue-100 text-blue-800 dark:bg-blue-950 dark:text-blue-300 border border-blue-300/40';
    }
    return (
      <span className={`inline-block rounded-full px-2.5 py-0.5 text-[9px] sm:text-[10px] font-black uppercase tracking-wider ${bg}`}>
        {label}
      </span>
    );
  };

  return (
    <div
      className={`rounded-3xl overflow-hidden shadow-lg border border-[#ebdcc4] bg-[#fffdfa] dark:border-[#381015] dark:bg-[#1a0a0d] transition transform hover:scale-105 ${
        isSelected ? 'ring-2 ring-red-600' : ''
      }`}
    >
      <img src={bannerUrl} alt={event.title} className="w-full h-40 object-cover" />
      <div className="p-4 space-y-2">
        <div className="flex flex-col gap-1 sm:flex-row sm:items-start sm:justify-between">
          <h3 className="font-bold text-[#2c1710] dark:text-[#fff8eb] text-base line-clamp-2 flex-1">{event.title}</h3>
          <div className="shrink-0 self-start">{statusBadge()}</div>
        </div>
        <p className="text-sm text-[#7a5c48] dark:text-[#decbaa]">{venueName}</p>
        <p className="text-xs text-[#7a5c48] dark:text-[#decbaa]">{venueLocation}</p>
        <p className="text-xs text-[#7a5c48] dark:text-[#decbaa]">
          {new Date(event.startAt).toLocaleDateString('id-ID', {
            day: 'numeric',
            month: 'short',
            year: 'numeric',
          })}{' '}
          {new Date(event.startAt).toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit' })} WIB
        </p>
        <div className="flex flex-wrap gap-1.5 mt-2">
          <button
            onClick={onSelect}
            className={`rounded-xl px-2.5 py-1.5 text-[11px] font-bold transition cursor-pointer ${
              isSelected
                ? 'bg-red-600 text-white font-black shadow-xs'
                : 'border border-[#ebdcc4] bg-[#fffdf8] text-[#5a3825] hover:bg-red-50 dark:border-[#45141b] dark:bg-[#200c10] dark:text-[#decbaa]'
            }`}
          >
            {isSelected ? '✓ Aktif' : 'Pilih'}
          </button>
          <button
            onClick={() => onEdit(event)}
            className="rounded-xl border border-amber-500/40 bg-amber-500/10 hover:bg-amber-500/20 px-2.5 py-1.5 text-[11px] font-bold text-amber-900 dark:text-amber-300 transition cursor-pointer"
            title="Edit Event Studio"
          >
            ⚙️ Edit
          </button>
          <button
            onClick={() => onPromote(event)}
            className="rounded-xl border border-purple-500/30 bg-purple-500/10 hover:bg-purple-500/20 px-2.5 py-1.5 text-[11px] font-bold text-purple-900 dark:text-purple-300 transition cursor-pointer"
            title="Materi Promosi"
          >
            Promosi
          </button>
          {(event.status === 'DRAFT' || event.status === 'PENDING_REVIEW') && onPublish && (
            <button
              onClick={() => onPublish(event)}
              className="rounded-xl bg-amber-500 hover:bg-amber-600 text-white px-2.5 py-1.5 text-[11px] font-black transition cursor-pointer"
              title="Publikasikan event ke publik langsung"
            >
              ⚡ Terbitkan
            </button>
          )}
          {!event.isVerified && event.status !== 'PENDING_REVIEW' && event.verificationStatus !== 'PENDING' && (
            <button
              onClick={() => onVerify(event)}
              className="rounded-xl bg-blue-600 hover:bg-blue-700 text-white px-2.5 py-1.5 text-[11px] font-black transition cursor-pointer"
              title="Ajukan verifikasi ke Superadmin"
            >
              🛡️ Verifikasi
            </button>
          )}
          {(event.status === 'PENDING_REVIEW' || event.verificationStatus === 'PENDING') && !event.isVerified && (
            <span className="rounded-xl border border-amber-300 bg-amber-50 dark:bg-amber-950/40 px-2 py-1.5 text-[10px] font-bold text-amber-700 dark:text-amber-300">
              ⏳ Menunggu ACC
            </span>
          )}
          {event.status === 'PUBLISHED' && (
            <button
              onClick={() => onComplete(event)}
              className="rounded-xl border border-blue-200 bg-blue-50/70 hover:bg-blue-100 dark:border-blue-900/60 dark:bg-blue-950/30 px-2 py-1.5 text-[11px] font-bold text-blue-700 dark:text-blue-300 transition cursor-pointer"
            >
              Selesai
            </button>
          )}
          {event.status !== 'CANCELLED' && event.status !== 'COMPLETED' && (
            <button
              onClick={() => onCancel(event)}
              className="rounded-xl border border-red-200 bg-red-50/70 hover:bg-red-100 dark:border-red-900/60 dark:bg-red-950/30 px-2.5 py-1.5 text-[11px] font-bold text-red-600 dark:text-red-400 transition cursor-pointer"
            >
              Batalkan
            </button>
          )}
          {onDelete && (
            <button
              onClick={() => onDelete(event)}
              className="rounded-xl border border-red-300 bg-red-600 hover:bg-red-700 px-2.5 py-1.5 text-[11px] font-black text-white transition cursor-pointer shadow-xs"
              title="Hapus Event secara permanen"
            >
              🗑️ Hapus
            </button>
          )}
        </div>
      </div>
    </div>
  );
};
