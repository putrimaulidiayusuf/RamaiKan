'use client';

import React from 'react';
import Navbar from '@/components/Navbar';
import Footer from '@/components/Footer';
import HeroSection from '@/components/sections/HeroSection';
import EcosystemSection from '@/components/sections/EcosystemSection';
import VisitorJourneyStory from '@/components/sections/VisitorJourneyStory';
import WebPlatformShowcase from '@/components/sections/WebPlatformShowcase';
import MobileAppsSection from '@/components/sections/MobileAppsSection';
import TechTrustSection from '@/components/sections/TechTrustSection';
import PricingSection from '@/components/sections/PricingSection';
import FaqSection from '@/components/sections/FaqSection';

export default function LandingPage() {
  const scrollToPricing = () => {
    const el = document.getElementById('harga');
    if (el) {
      el.scrollIntoView({ behavior: 'smooth' });
    }
  };

  return (
    <main className="min-h-screen bg-[var(--bg-main)] text-[var(--text-main)] selection:bg-[#EC5B13] selection:text-white transition-colors duration-300">
      {/* Navigation Bar */}
      <Navbar onOpenOrderModal={scrollToPricing} />

      {/* Hero Section with 3D Holographic Ticket */}
      <HeroSection onOpenOrderModal={scrollToPricing} />

      {/* Ecosystem Section with Interactive 5 Categories & Connected Canvas */}
      <EcosystemSection />

      {/* "From Ticket to Venue" 7-Stage Scroll Storytelling */}
      <VisitorJourneyStory />

      {/* Web Platform Showcase (Event Management, Seat Map, Compliance Review, Gates) */}
      <WebPlatformShowcase />

      {/* Mobile Apps Section (Gate Staff Offline SQLite Scanner & Cashier POS) */}
      <MobileAppsSection />

      {/* Architecture, Go Backend & Trust Section */}
      <TechTrustSection />

      {/* Self-Service Custom Package Builder & Direct Midtrans Snap Checkout */}
      <PricingSection />

      {/* FAQ Accordion Section */}
      <FaqSection />

      {/* Clean Modern Editorial Footer */}
      <Footer />
    </main>
  );
}

