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
import OrderModal from '@/components/sections/OrderModal';
import OrderSuccessModal from '@/components/sections/OrderSuccessModal';

import { PRICING_PLANS, PricingPlan } from '@/config/pricingPlans';
import { DURATION_OPTIONS, DurationOption } from '@/config/durationOptions';
import { OrderRequestPayload } from '@/config/contactConfig';

export default function LandingPage() {
  // Modal State
  const [isOrderModalOpen, setIsOrderModalOpen] = useState(false);
  const [isSuccessModalOpen, setIsSuccessModalOpen] = useState(false);
  const [selectedPlan, setSelectedPlan] = useState<PricingPlan>(PRICING_PLANS[1]); // Default PRO
  const [selectedDuration, setSelectedDuration] = useState<DurationOption>(DURATION_OPTIONS[1]); // Default 6m
  const [submittedOrder, setSubmittedOrder] = useState<OrderRequestPayload | null>(null);

  const handleOpenOrderModal = () => {
    setIsOrderModalOpen(true);
  };

  const handleSelectPlan = (plan: PricingPlan, duration: DurationOption) => {
    setSelectedPlan(plan);
    setSelectedDuration(duration);
    setIsOrderModalOpen(true);
  };

  const handleOrderSuccess = (order: OrderRequestPayload) => {
    setSubmittedOrder(order);
    setIsOrderModalOpen(false);
    setIsSuccessModalOpen(true);
  };

  return (
    <main className="min-h-screen bg-[var(--bg-main)] text-[var(--text-main)] selection:bg-[#EC5B13] selection:text-white transition-colors duration-300">
      {/* Navigation Bar */}
      <Navbar onOpenOrderModal={handleOpenOrderModal} />

      {/* Hero Section with 3D Holographic Ticket */}
      <HeroSection onOpenOrderModal={handleOpenOrderModal} />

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

      {/* Pricing & Account Packages with 1/6/12 Month Discount Switcher */}
      <PricingSection onSelectPlan={handleSelectPlan} />

      {/* FAQ Accordion Section */}
      <FaqSection />

      {/* Clean Modern Editorial Footer */}
      <Footer />

      {/* Order Request Modal */}
      <OrderModal
        isOpen={isOrderModalOpen}
        onClose={() => setIsOrderModalOpen(false)}
        selectedPlan={selectedPlan}
        selectedDuration={selectedDuration}
        onSuccess={handleOrderSuccess}
      />

      {/* Order Success Modal with Mandatory WhatsApp Link */}
      <OrderSuccessModal
        isOpen={isSuccessModalOpen}
        onClose={() => setIsSuccessModalOpen(false)}
        order={submittedOrder}
      />
    </main>
  );
}
