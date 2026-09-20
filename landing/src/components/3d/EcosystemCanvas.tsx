'use client';

import React, { useState } from 'react';
import { ECOSYSTEM_NODES, EcosystemNode } from '@/config/ecosystemData';
import { 
  Compass, Ticket, ScanLine, MapPin, 
  Wallet, Store, Smartphone, LayoutDashboard, 
  CheckCircle2, ArrowRight, ShieldCheck, Zap 
} from 'lucide-react';

const iconMap: { [key: string]: React.ComponentType<{ className?: string }> } = {
  Compass,
  Ticket,
  ScanLine,
  MapPin,
  Wallet,
  Store,
  Smartphone,
  LayoutDashboard,
};

export default function EcosystemCanvas() {
  const [activeNodeId, setActiveNodeId] = useState<string>('gate');
  const activeNode = ECOSYSTEM_NODES.find((n) => n.id === activeNodeId) || ECOSYSTEM_NODES[0];
  const ActiveIcon = iconMap[activeNode.iconName] || LayoutDashboard;

  return (
    <div className="relative w-full py-6">
      {/* Background Radial Glow */}
      <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[600px] h-[350px] bg-gradient-to-r from-[#EC5B13]/20 via-[#DC2626]/20 to-purple-600/15 rounded-full filter blur-[100px] pointer-events-none -z-10" />

      {/* Interactive Node Flow Track (Horizontal Scroller / Grid) */}
      <div className="flex flex-wrap items-center justify-center gap-3 sm:gap-4 max-w-5xl mx-auto px-4">
        {ECOSYSTEM_NODES.map((node, index) => {
          const Icon = iconMap[node.iconName] || SparklesIcon;
          const isActive = node.id === activeNodeId;

          return (
            <button
              key={node.id}
              onClick={() => setActiveNodeId(node.id)}
              className={`group relative flex items-center gap-2.5 px-4 py-2.5 rounded-2xl border transition-all duration-300 ${
                isActive
                  ? 'bg-orange-50/90 dark:bg-gradient-to-r dark:from-white/15 dark:to-white/5 border-[#EC5B13] shadow-[0_0_25px_rgba(236,91,19,0.25)] scale-105'
                  : 'bg-white/80 dark:bg-white/5 border-stone-200 dark:border-white/10 hover:border-orange-400/40 dark:hover:border-white/25 hover:bg-stone-100 dark:hover:bg-white/10 opacity-90 hover:opacity-100'
              }`}
            >
              <div
                className={`w-8 h-8 rounded-xl flex items-center justify-center transition-transform group-hover:scale-110 ${
                  isActive
                    ? 'bg-gradient-to-tr from-[#EC5B13] to-[#DC2626] text-white shadow-md'
                    : 'bg-stone-100 dark:bg-white/10 text-stone-700 dark:text-slate-300'
                }`}
              >
                <Icon className="w-4 h-4" />
              </div>
              <div className="text-left">
                <div className="text-[10px] font-mono tracking-wider uppercase text-stone-500 dark:text-slate-400">
                  0{index + 1} • {node.role.split(' ')[0]}
                </div>
                <div className={`text-xs font-bold leading-tight ${isActive ? 'text-stone-950 dark:text-white' : 'text-stone-700 dark:text-slate-300'}`}>
                  {node.title.split(' ')[0]} {node.title.split(' ')[1] || ''}
                </div>
              </div>

              {isActive && (
                <span className="absolute -top-1 -right-1 w-2.5 h-2.5 rounded-full bg-[#EC5B13] ring-4 ring-[#EC5B13]/20 animate-ping" />
              )}
            </button>
          );
        })}
      </div>

      {/* Active Node Deep-Dive Showcase Card */}
      <div className="mt-8 max-w-4xl mx-auto px-4">
        <div className="relative rounded-[32px] overflow-hidden glass-panel p-6 sm:p-10 border border-stone-200 dark:border-white/15 shadow-2xl">
          {/* Subtle Ambient Corner Glow */}
          <div className="absolute top-0 right-0 w-80 h-80 bg-gradient-to-bl from-[#EC5B13]/20 to-transparent rounded-full filter blur-3xl pointer-events-none" />

          <div className="relative z-10 grid grid-cols-1 lg:grid-cols-12 gap-8 items-center">
            {/* Left Col: Info & Story */}
            <div className="lg:col-span-7 space-y-4">
              <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full text-xs font-bold bg-[#EC5B13]/15 text-[#EC5B13] border border-[#EC5B13]/30">
                <Zap className="w-3.5 h-3.5" />
                <span>{activeNode.role}</span>
                <span className="opacity-30">•</span>
                <span className="text-stone-600 dark:text-slate-300 font-mono text-[11px]">{activeNode.badge}</span>
              </div>

              <h3 className="text-2xl sm:text-3xl font-black text-stone-950 dark:text-white tracking-tight leading-snug">
                {activeNode.title}
              </h3>

              <p className="text-sm sm:text-base text-stone-600 dark:text-slate-300/90 leading-relaxed">
                {activeNode.description}
              </p>

              {/* Capabilities Checklist */}
              <div className="pt-2">
                <div className="text-xs font-bold text-stone-500 dark:text-slate-400 uppercase tracking-wider mb-2.5">
                  Kapabilitas Inti yang Tersedia:
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  {activeNode.capabilities.map((cap, i) => (
                    <div key={i} className="flex items-center gap-2 text-xs text-stone-800 dark:text-slate-200">
                      <CheckCircle2 className="w-4 h-4 text-emerald-500 dark:text-emerald-400 flex-shrink-0" />
                      <span>{cap}</span>
                    </div>
                  ))}
                </div>
              </div>
            </div>

            {/* Right Col: Visual Interactive Badge */}
            <div className="lg:col-span-5 flex flex-col items-center justify-center p-6 rounded-2xl bg-stone-100/90 dark:bg-black/40 border border-stone-200 dark:border-white/10 text-center">
              <div className="w-20 h-20 rounded-3xl bg-gradient-to-tr from-[#EC5B13] to-[#DC2626] flex items-center justify-center text-white shadow-2xl shadow-orange-600/30 mb-4 animate-float-slow">
                <ActiveIcon className="w-10 h-10" />
              </div>
              <div className="text-sm font-black text-stone-900 dark:text-white">{activeNode.role}</div>
              <div className="text-xs text-stone-500 dark:text-slate-400 mt-1 max-w-xs">{activeNode.tagline}</div>
              
              <div className="mt-5 w-full pt-4 border-t border-stone-200 dark:border-white/10 flex items-center justify-between text-[11px] text-stone-500 dark:text-slate-400 font-mono">
                <span>STATUS: OPERASIONAL</span>
                <span className="text-emerald-600 dark:text-emerald-400 flex items-center gap-1">
                  <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse" /> TERHUBUNG
                </span>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

function SparklesIcon(props: React.SVGProps<SVGSVGElement>) {
  return (
    <svg fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2} {...props}>
      <path strokeLinecap="round" strokeLinejoin="round" d="M5 3v4M3 5h4M6 17v4m-2-2h4m5-16l2.286 6.857L21 12l-5.714 2.143L13 21l-2.286-6.857L5 12l5.714-2.143L13 3z" />
    </svg>
  );
}
