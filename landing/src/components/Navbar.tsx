'use client';

import React, { useState, useEffect } from 'react';
import Link from 'next/link';
import { Ticket, Menu, X, ArrowUpRight, Sparkles, Sun, Moon } from 'lucide-react';
import { CONTACT_CONFIG } from '@/config/contactConfig';
import { useTheme } from '@/context/ThemeContext';

interface NavbarProps {
  onOpenOrderModal: () => void;
}

export default function Navbar({ onOpenOrderModal }: NavbarProps) {
  const [scrolled, setScrolled] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const { theme, toggleTheme, mounted } = useTheme();

  useEffect(() => {
    const handleScroll = () => {
      setScrolled(window.scrollY > 20);
    };
    window.addEventListener('scroll', handleScroll);
    return () => window.removeEventListener('scroll', handleScroll);
  }, []);

  const navLinks = [
    { label: 'Ekosistem', href: '#ekosistem' },
    { label: 'Alur Tiket', href: '#alur-tiket' },
    { label: 'Web Platform', href: '#web-platform' },
    { label: 'Mobile Apps', href: '#mobile-apps' },
    { label: 'Teknologi', href: '#teknologi' },
    { label: 'Paket Harga', href: '#harga' },
    { label: 'FAQ', href: '#faq' },
  ];

  return (
    <header
      className={`fixed top-0 left-0 right-0 z-50 transition-all duration-300 ${
        scrolled
          ? 'bg-[#FFFDF9]/90 dark:bg-[#080304]/85 backdrop-blur-xl border-b border-stone-200/80 dark:border-white/10 shadow-lg shadow-orange-950/5 dark:shadow-2xl dark:shadow-black/60 py-3.5'
          : 'bg-transparent py-5'
      }`}
    >
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 flex items-center justify-between">
        {/* Brand Logo */}
        <Link href="/" className="flex items-center gap-3 group">
          <div className="w-10 h-10 rounded-2xl bg-gradient-to-tr from-[#EC5B13] via-[#DC2626] to-amber-500 flex items-center justify-center text-white shadow-lg shadow-orange-600/30 group-hover:scale-105 transition-transform">
            <Ticket className="w-5 h-5" />
          </div>
          <div className="flex flex-col">
            <div className="flex items-center gap-1.5">
              <span className="text-xl font-black tracking-tight text-stone-900 dark:text-white group-hover:text-orange-500 transition-colors">
                RamaiKan
              </span>
              <span className="px-1.5 py-0.5 rounded text-[9px] font-extrabold bg-[#EC5B13]/15 text-[#EC5B13] border border-[#EC5B13]/30">
                PRO
              </span>
            </div>
            <span className="text-[10px] text-stone-500 dark:text-slate-400 font-medium tracking-wide">
              One Event. One Ecosystem.
            </span>
          </div>
        </Link>

        {/* Desktop Navigation Links */}
        <nav className="hidden md:flex items-center gap-1.5 p-1 rounded-full bg-stone-100/80 dark:bg-white/5 border border-stone-200/80 dark:border-white/10 backdrop-blur-md">
          {navLinks.map((link) => (
            <a
              key={link.label}
              href={link.href}
              className="px-4 py-1.5 rounded-full text-xs font-medium text-stone-700 dark:text-slate-300 hover:text-stone-950 dark:hover:text-white hover:bg-stone-200/60 dark:hover:bg-white/10 transition-all"
            >
              {link.label}
            </a>
          ))}
        </nav>

        {/* Action Buttons */}
        <div className="hidden lg:flex items-center gap-2.5">
          {/* Light / Dark Mode Toggle */}
          <button
            onClick={toggleTheme}
            className="p-2.5 rounded-xl bg-stone-100 dark:bg-white/5 hover:bg-stone-200/70 dark:hover:bg-white/10 border border-stone-200/80 dark:border-white/10 text-stone-700 dark:text-slate-300 hover:text-stone-900 dark:hover:text-white transition-all"
            title={mounted ? (theme === 'dark' ? 'Ganti ke Mode Terang (Light Mode)' : 'Ganti ke Mode Gelap (Dark Mode)') : 'Ganti Mode Tampilan'}
            aria-label="Toggle Theme"
            suppressHydrationWarning
          >
            {mounted ? (
              theme === 'dark' ? (
                <Sun className="w-4 h-4 text-amber-400 animate-spin-slow" />
              ) : (
                <Moon className="w-4 h-4 text-amber-600" />
              )
            ) : (
              <Sun className="w-4 h-4 text-amber-400" />
            )}
          </button>

          <a
            href={CONTACT_CONFIG.APP_URL}
            target="_blank"
            rel="noopener noreferrer"
            className="flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-semibold text-stone-700 dark:text-slate-300 hover:text-stone-950 dark:hover:text-white bg-stone-100/80 dark:bg-white/5 hover:bg-stone-200/70 dark:hover:bg-white/10 border border-stone-200/80 dark:border-white/10 transition-all"
          >
            <span>Buka Web App</span>
            <ArrowUpRight className="w-3.5 h-3.5 text-stone-400 dark:text-slate-400" />
          </a>

          <button
            onClick={onOpenOrderModal}
            className="flex items-center gap-1.5 px-4.5 py-2.5 rounded-xl text-xs font-bold text-white bg-gradient-to-r from-[#EC5B13] to-[#DC2626] shadow-lg shadow-orange-600/25 hover:shadow-orange-600/40 hover:brightness-110 active:scale-95 transition-all"
          >
            <Sparkles className="w-3.5 h-3.5" />
            <span>Pesan Akun Penyelenggara</span>
          </button>
        </div>

        {/* Mobile Controls (Menu + Theme Toggle) */}
        <div className="flex items-center gap-2 md:hidden">
          <button
            onClick={toggleTheme}
            className="p-2 rounded-xl bg-stone-100 dark:bg-white/5 border border-stone-200/80 dark:border-white/10 text-stone-700 dark:text-slate-300"
            aria-label="Toggle Theme"
            suppressHydrationWarning
          >
            {mounted ? (
              theme === 'dark' ? (
                <Sun className="w-5 h-5 text-amber-400" />
              ) : (
                <Moon className="w-5 h-5 text-amber-600" />
              )
            ) : (
              <Sun className="w-5 h-5 text-amber-400" />
            )}
          </button>

          <button
            onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
            className="p-2 rounded-xl bg-stone-100 dark:bg-white/5 border border-stone-200/80 dark:border-white/10 text-stone-700 dark:text-slate-300 hover:text-stone-950 dark:hover:text-white"
            aria-label="Toggle menu"
          >
            {mobileMenuOpen ? <X className="w-6 h-6" /> : <Menu className="w-6 h-6" />}
          </button>
        </div>
      </div>

      {/* Mobile Menu Drawer */}
      {mobileMenuOpen && (
        <div className="md:hidden px-4 pt-3 pb-6 bg-[#FFFDF9]/95 dark:bg-[#0E0407]/95 backdrop-blur-2xl border-b border-stone-200/80 dark:border-white/10 space-y-3 animate-in fade-in slide-in-from-top-4">
          <nav className="flex flex-col space-y-1">
            {navLinks.map((link) => (
              <a
                key={link.label}
                href={link.href}
                onClick={() => setMobileMenuOpen(false)}
                className="px-4 py-2.5 rounded-xl text-sm font-medium text-stone-800 dark:text-slate-200 hover:bg-stone-100 dark:hover:bg-white/10"
              >
                {link.label}
              </a>
            ))}
          </nav>

          <div className="pt-3 border-t border-stone-200/80 dark:border-white/10 flex flex-col gap-2">
            {/* Theme Toggle in Drawer */}
            <button
              onClick={toggleTheme}
              className="w-full py-2.5 px-4 rounded-xl flex items-center justify-between text-xs font-semibold text-stone-800 dark:text-slate-200 bg-stone-100 dark:bg-white/10 border border-stone-200 dark:border-white/15"
              suppressHydrationWarning
            >
              <span>Mode Tampilan</span>
              <span className="flex items-center gap-1.5 text-orange-600 dark:text-orange-400 font-bold">
                {mounted ? (
                  <>
                    {theme === 'dark' ? <Sun className="w-4 h-4 text-amber-400" /> : <Moon className="w-4 h-4 text-amber-600" />}
                    {theme === 'dark' ? 'Mode Gelap (Dark)' : 'Mode Terang (Light)'}
                  </>
                ) : (
                  <>
                    <Sun className="w-4 h-4 text-amber-400" />
                    <span>Mode Gelap (Dark)</span>
                  </>
                )}
              </span>
            </button>

            <a
              href={CONTACT_CONFIG.APP_URL}
              target="_blank"
              rel="noopener noreferrer"
              className="w-full py-2.5 rounded-xl text-center text-xs font-semibold text-stone-900 dark:text-white bg-stone-200/70 dark:bg-white/10 border border-stone-300/80 dark:border-white/15"
            >
              Buka Web Platform RamaiKan ↗
            </a>
            <button
              onClick={() => {
                setMobileMenuOpen(false);
                onOpenOrderModal();
              }}
              className="w-full py-3 rounded-xl text-center text-xs font-bold text-white bg-gradient-to-r from-[#EC5B13] to-[#DC2626] shadow-lg shadow-orange-600/30"
            >
              Pesan Akun Penyelenggara →
            </button>
          </div>
        </div>
      )}
    </header>
  );
}
