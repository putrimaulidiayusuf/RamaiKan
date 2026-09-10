import { createBrowserRouter } from 'react-router-dom';
import RootLayout from '../layouts/RootLayout';
import HomePage from '../pages/visitor/HomePage';
import EventsPage from '../pages/visitor/EventsPage';
import EventDetailPage from '../pages/visitor/EventDetailPage';
import EventBuyTicketPage from '../pages/visitor/EventBuyTicketPage';
import CheckoutPage from '../pages/visitor/CheckoutPage';
import PaymentSuccessPage from '../pages/visitor/PaymentSuccessPage';
import TicketsPage from '../pages/visitor/TicketsPage';
import WalletPage from '../pages/visitor/WalletPage';
import LoginPage from '../pages/auth/LoginPage';
import RegisterPage from '../pages/auth/RegisterPage';
import OAuthCallbackPage from '../pages/auth/OAuthCallbackPage';
import OrganizerDashboardPage from '../pages/organizer/OrganizerDashboardPage';
import VendorDashboardPage from '../pages/vendor/VendorDashboardPage';
import GateDashboardPage from '../pages/gate/GateDashboardPage';
import AdminDashboardPage from '../pages/admin/AdminDashboardPage';
import TermsPage from '../pages/legal/TermsPage';
import PrivacyPage from '../pages/legal/PrivacyPage';
import OrganizerProfilePage from '../pages/visitor/OrganizerProfilePage';
import WishlistPage from '../pages/visitor/WishlistPage';
import SettingsPage from '../pages/settings/SettingsPage';
import ProtectedRoute from '../components/ProtectedRoute';

export const router = createBrowserRouter([
  {
    path: '/',
    element: <RootLayout />,
    children: [
      {
        index: true,
        element: <HomePage />,
      },
      {
        path: 'terms',
        element: <TermsPage />,
      },
      {
        path: 'privacy',
        element: <PrivacyPage />,
      },
      {
        path: 'login',
        element: <LoginPage />,
      },
      {
        path: 'register',
        element: <RegisterPage />,
      },
      {
        path: 'auth/callback',
        element: <OAuthCallbackPage />,
      },
      {
        path: 'events',
        element: <EventsPage />,
      },
      {
        path: 'events/:id',
        element: <EventDetailPage />,
      },
      {
        path: 'events/:id/buy',
        element: <EventBuyTicketPage />,
      },
      {
        path: 'organizers/:id',
        element: <OrganizerProfilePage />,
      },
      {
        path: 'checkout/:holdId',
        element: (
          <ProtectedRoute allowedRoles={['VISITOR', 'ORGANIZER', 'VENDOR']}>
            <CheckoutPage />
          </ProtectedRoute>
        ),
      },
      {
        path: 'payment/:paymentId',
        element: (
          <ProtectedRoute allowedRoles={['VISITOR', 'ORGANIZER', 'VENDOR']}>
            <PaymentSuccessPage />
          </ProtectedRoute>
        ),
      },
      {
        path: 'tickets',
        element: (
          <ProtectedRoute allowedRoles={['VISITOR', 'ORGANIZER', 'VENDOR']}>
            <TicketsPage />
          </ProtectedRoute>
        ),
      },
      {
        path: 'wishlist',
        element: (
          <ProtectedRoute allowedRoles={['VISITOR', 'ORGANIZER', 'VENDOR']}>
            <WishlistPage />
          </ProtectedRoute>
        ),
      },
      {
        path: 'favorites',
        element: (
          <ProtectedRoute allowedRoles={['VISITOR', 'ORGANIZER', 'VENDOR']}>
            <WishlistPage />
          </ProtectedRoute>
        ),
      },
      {
        path: 'wallet',
        element: (
          <ProtectedRoute allowedRoles={['VISITOR', 'ORGANIZER', 'VENDOR']}>
            <WalletPage />
          </ProtectedRoute>
        ),
      },
      {
        path: 'organizer',
        element: (
          <ProtectedRoute allowedRoles={['ORGANIZER']}>
            <OrganizerDashboardPage />
          </ProtectedRoute>
        ),
      },
      {
        path: 'vendor',
        element: (
          <ProtectedRoute allowedRoles={['VENDOR']}>
            <VendorDashboardPage />
          </ProtectedRoute>
        ),
      },
      {
        path: 'gate',
        element: (
          <ProtectedRoute allowedRoles={['GATE_STAFF']}>
            <GateDashboardPage />
          </ProtectedRoute>
        ),
      },
      {
        path: 'admin',
        element: (
          <ProtectedRoute allowedRoles={['SUPER_ADMIN']}>
            <AdminDashboardPage />
          </ProtectedRoute>
        ),
      },
      {
        path: 'settings',
        element: (
          <ProtectedRoute allowedRoles={['VISITOR', 'ORGANIZER', 'VENDOR']}>
            <SettingsPage />
          </ProtectedRoute>
        ),
      },
      {
        path: '*',
        element: (
          <div className="py-16 text-center">
            <h2 className="text-3xl font-extrabold text-slate-900 dark:text-white">404 - Halaman Tidak Ditemukan</h2>
            <p className="mt-2 text-sm text-slate-600 dark:text-slate-400">
              Halaman yang Anda cari tidak tersedia.
            </p>
          </div>
        ),
      },
    ],
  },
]);

export default router;
