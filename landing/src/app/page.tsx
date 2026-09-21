'use client';

import React, { useState } from 'react';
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
import SubscriptionCheckoutModal from '@/components/sections/SubscriptionCheckoutModal';
import CustomPackageBuilderModal from '@/components/sections/CustomPackageBuilderModal';

import { PRICING_PLANS, PricingPlan } from '@/config/pricingPlans';
import { DURATION_OPTIONS, DurationOption } from '@/config/durationOptions';

export default function LandingPage() {
  // Modal State
  const [isCheckoutModalOpen, setIsCheckoutModalOpen] = useState(false);
  const [isCustomBuilderOpen, setIsCustomBuilderOpen] = useState(false);
  const [selectedPlan, setSelectedPlan] = useState<PricingPlan>(PRICING_PLANS[2]); // Default Organizer Pro ⭐
  const [selectedDuration, setSelectedDuration] = useState<DurationOption>(DURATION_OPTIONS[2]); // Default 6m

  const handleOpenCheckoutModal = () => {
    setIsCheckoutModalOpen(true);
  };

  const handleOpenCustomBuilder = () => {
    setIsCustomBuilderOpen(true);
  };

  const handleSelectPlan = (plan: PricingPlan, duration: DurationOption) => {
    setSelectedPlan(plan);
    setSelectedDuration(duration);
    setIsCheckoutModalOpen(true);
  };

  return (
    <main className="min-h-screen bg-[var(--bg-main)] text-[var(--text-main)] selection:bg-[#EC5B13] selection:text-white transition-colors duration-300">
      {/* Navigation Bar */}
      <Navbar onOpenOrderModal={handleOpenCheckoutModal} />

      {/* Hero Section with 3D Holographic Ticket */}
      <HeroSection onOpenOrderModal={handleOpenCheckoutModal} />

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

      {/* Pricing & Account Packages with 1/3/6/12 Month Discount Switcher */}
      <PricingSection
        onSelectPlan={handleSelectPlan}
        onOpenCustomBuilder={handleOpenCustomBuilder}
      />

      {/* FAQ Accordion Section */}
      <FaqSection />

      {/* Clean Modern Editorial Footer */}
      <Footer />

      {/* Self-Service Preset Subscription Checkout Modal (Direct Midtrans Snap) */}
      <SubscriptionCheckoutModal
        isOpen={isCheckoutModalOpen}
        onClose={() => setIsCheckoutModalOpen(false)}
        selectedPlan={selectedPlan}
        selectedDuration={selectedDuration}
      />

      {/* Self-Service Custom Package Builder Modal (Build Your Own Plan + Direct Midtrans Snap) */}
      <CustomPackageBuilderModal
        isOpen={isCustomBuilderOpen}
        onClose={() => setIsCustomBuilderOpen(false)}
        initialDuration={selectedDuration}
      />
    </main>
  );
}
