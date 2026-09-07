import React from 'react';
import { ChevronLeft, ChevronRight } from 'lucide-react';

type PaginationProps = {
  totalItems: number;
  currentPage: number;
  totalPages: number;
  onPageChange: (page: number) => void;
  pageSize?: number;
  /** Optional ID for accessibility */
  paginationId?: string;
};

export const Pagination: React.FC<PaginationProps> = ({
  totalItems,
  currentPage,
  totalPages,
  onPageChange,
  pageSize = 10,
  paginationId = 'ramai-pagination',
}) => {
  const safeTotalPages = Math.max(1, totalPages);
  const startItem = totalItems === 0 ? 0 : (currentPage - 1) * pageSize + 1;
  const endItem = Math.min(currentPage * pageSize, totalItems);

  return (
    <div
      className="flex flex-col sm:flex-row items-center justify-between gap-3 border-t border-[#ebdcc4]/80 px-5 py-3.5 dark:border-[#381015]/80 bg-[#fffdfa]/60 dark:bg-[#1a0a0d]/60 backdrop-blur-xs rounded-b-3xl"
      id={paginationId}
    >
      <span className="text-xs font-semibold text-[#7a5c48] dark:text-[#decbaa]">
        Menampilkan <strong className="text-[#2c1710] dark:text-[#fff8eb]">{startItem}–{endItem}</strong> dari{' '}
        <strong className="text-[#2c1710] dark:text-[#fff8eb]">{totalItems}</strong> data{' '}
        <span className="opacity-80">(Halaman {currentPage} dari {safeTotalPages})</span>
      </span>
      <div className="flex items-center gap-2">
        <button
          type="button"
          disabled={currentPage <= 1}
          onClick={() => onPageChange(Math.max(1, currentPage - 1))}
          className="inline-flex items-center space-x-1 rounded-xl border border-[#ebdcc4] bg-[#fffdfa] px-3 py-1.5 text-xs font-bold text-[#5a3825] shadow-2xs hover:border-red-400 hover:text-red-600 hover:bg-rose-50/40 active:scale-95 disabled:opacity-40 disabled:pointer-events-none dark:border-[#45141b] dark:bg-[#200c10] dark:text-[#decbaa] dark:hover:border-red-500/60 transition cursor-pointer"
        >
          <ChevronLeft className="h-3.5 w-3.5" />
          <span>Prev</span>
        </button>
        <button
          type="button"
          disabled={currentPage >= safeTotalPages}
          onClick={() => onPageChange(Math.min(safeTotalPages, currentPage + 1))}
          className="inline-flex items-center space-x-1 rounded-xl border border-[#ebdcc4] bg-[#fffdfa] px-3 py-1.5 text-xs font-bold text-[#5a3825] shadow-2xs hover:border-red-400 hover:text-red-600 hover:bg-rose-50/40 active:scale-95 disabled:opacity-40 disabled:pointer-events-none dark:border-[#45141b] dark:bg-[#200c10] dark:text-[#decbaa] dark:hover:border-red-500/60 transition cursor-pointer"
        >
          <span>Next</span>
          <ChevronRight className="h-3.5 w-3.5" />
        </button>
      </div>
    </div>
  );
};

