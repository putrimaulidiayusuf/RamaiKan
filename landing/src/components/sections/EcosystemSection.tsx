'use client';

import React from 'react';
import EcosystemCanvas from '@/components/3d/EcosystemCanvas';
import { Layers } from 'lucide-react';

export default function EcosystemSection() {
  return (
    <section id="ekosistem" className="relative py-24 sm:py-32 overflow-hidden border-t border-stone-200/80 dark:border-white/5">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        
        {/* Section Header */}
        <div className="text-center max-w-3xl mx-auto space-y-4">
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-[#EC5B13]/10 border border-[#EC5B13]/25 text-[#EC5B13] text-xs font-bold uppercase tracking-wider">
            <Layers className="w-3.5 h-3.5" />
            <span>Ekosistem Terintegrasi</span>
          </div>

          <h2 className="text-3xl sm:text-5xl font-black text-stone-950 dark:text-white tracking-tight leading-tight">
            Satu Acara.{' '}
            <span className="text-gradient-coral">
              Satu Ekosistem Terkoneksi.
            </span>
          </h2>

          <p className="text-base sm:text-lg text-stone-600 dark:text-slate-300">
            Tidak ada lagi aplikasi pihak ketiga yang terpisah. Dari tiket masuk, pemindai pintu, hingga transaksi jajan di stan festival — seluruh tim bergerak dalam satu data riil.
          </p>
        </div>

        {/* Interactive Ecosystem Canvas Explorer */}
        <div className="mt-12">
          <EcosystemCanvas />
        </div>

      </div>
    </section>
  );
}
