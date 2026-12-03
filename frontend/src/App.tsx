import React from 'react';
import { HashRouter, Link, Navigate, Route, Routes } from 'react-router-dom';
import { AuthProvider, useAuth } from './context/AuthContext';
import { getPortalHomeForRole } from './services/apiClient';
import { UserRole } from './types';
import { PublicLayout } from './components/layout/SiteLayout';
import { LoadingSpinner } from './components/ui/CommonUI';
import {
  AboutPage,
  ContactSupportPage,
  FaqsPage,
  HomePage,
  HowItWorksPage,
  PricingPage,
  PrivacyPage,
  TermsPage
} from './pages/PublicPages';
import { CatalogPage, PartDetailPage, SupplierProfilePage } from './pages/CatalogAndPartPages';
import { AdminLoginPage, LoginPage, RegisterPage } from './pages/AuthPages';
import {
  BulkRfqBuilderPage,
  BuyerDashboardPage,
  BuyerMessagesPage,
  BuyerRfqDetailPage,
  BuyerSettingsPage
} from './pages/BuyerPortalPages';
import {
  SupplierCatalogPage,
  SupplierDashboardPage,
  SupplierMessagesPage,
  SupplierRfqBidPage,
  SupplierSettingsPage,
  SupplierVerificationPage
} from './pages/SupplierPortalPages';
import {
  AdminAnalyticsPage,
  AdminAutomationPage,
  AdminBillingLedgerPage,
  AdminDashboardPage,
  AdminUsersAndOpsPage,
  AdminVerificationPage
} from './pages/AdminPortalPages';

const ProtectedRoute: React.FC<{
  allowedRoles: UserRole[];
  children: React.ReactElement;
}> = ({ allowedRoles, children }) => {
  const { user, loading, isAuthenticated } = useAuth();

  if (loading) {
    return (
      <PublicLayout>
        <LoadingSpinner label="Verifying session..." />
      </PublicLayout>
    );
  }

  if (!isAuthenticated || !user) {
    const loginPath = allowedRoles.includes('ADMIN') && allowedRoles.length === 1 ? '/admin-login' : '/login';
    return <Navigate to={loginPath} replace />;
  }

  if (!allowedRoles.includes(user.role)) {
    return <Navigate to={getPortalHomeForRole(user.role)} replace />;
  }

  return children;
};

const NotFoundPage: React.FC = () => (
  <PublicLayout>
    <section className="section">
      <div className="container" style={{ textAlign: 'center', maxWidth: 520 }}>
        <h1>404 — Page Not Found</h1>
        <p className="text-muted">The requested IndustroLink™ page does not exist.</p>
        <Link to="/" className="btn btn-primary">
          Return to Homepage
        </Link>
      </div>
    </section>
  </PublicLayout>
);

export const App: React.FC = () => {
  return (
    <AuthProvider>
      <HashRouter>
        <Routes>
          {/* Public Routes */}
          <Route path="/" element={<HomePage />} />
          <Route path="/catalog" element={<CatalogPage />} />
          <Route path="/parts/:partId" element={<PartDetailPage />} />
          <Route path="/suppliers/:supplierId" element={<SupplierProfilePage />} />
          <Route path="/how-it-works" element={<HowItWorksPage />} />
          <Route path="/pricing" element={<PricingPage />} />
          <Route path="/about" element={<AboutPage />} />
          <Route path="/contact" element={<ContactSupportPage />} />
          <Route path="/faqs" element={<FaqsPage />} />
          <Route path="/terms" element={<TermsPage />} />
          <Route path="/privacy" element={<PrivacyPage />} />
          <Route path="/login" element={<LoginPage />} />
          <Route path="/register" element={<RegisterPage />} />
          <Route path="/admin-login" element={<AdminLoginPage />} />

          {/* Industrial Buyer Portal */}
          <Route
            path="/buyer/dashboard"
            element={
              <ProtectedRoute allowedRoles={['BUYER']}>
                <BuyerDashboardPage />
              </ProtectedRoute>
            }
          />
          <Route
            path="/buyer/rfq/new"
            element={
              <ProtectedRoute allowedRoles={['BUYER']}>
                <BulkRfqBuilderPage />
              </ProtectedRoute>
            }
          />
          <Route
            path="/buyer/rfq/:rfqId"
            element={
              <ProtectedRoute allowedRoles={['BUYER']}>
                <BuyerRfqDetailPage />
              </ProtectedRoute>
            }
          />
          <Route
            path="/buyer/messages"
            element={
              <ProtectedRoute allowedRoles={['BUYER']}>
                <BuyerMessagesPage />
              </ProtectedRoute>
            }
          />
          <Route
            path="/buyer/settings"
            element={
              <ProtectedRoute allowedRoles={['BUYER']}>
                <BuyerSettingsPage />
              </ProtectedRoute>
            }
          />

          {/* OEM Supplier Portal */}
          <Route
            path="/supplier/dashboard"
            element={
              <ProtectedRoute allowedRoles={['SUPPLIER']}>
                <SupplierDashboardPage />
              </ProtectedRoute>
            }
          />
          <Route
            path="/supplier/catalog"
            element={
              <ProtectedRoute allowedRoles={['SUPPLIER']}>
                <SupplierCatalogPage />
              </ProtectedRoute>
            }
          />
          <Route
            path="/supplier/rfqs/:rfqId"
            element={
              <ProtectedRoute allowedRoles={['SUPPLIER']}>
                <SupplierRfqBidPage />
              </ProtectedRoute>
            }
          />
          <Route
            path="/supplier/verification"
            element={
              <ProtectedRoute allowedRoles={['SUPPLIER']}>
                <SupplierVerificationPage />
              </ProtectedRoute>
            }
          />
          <Route
            path="/supplier/messages"
            element={
              <ProtectedRoute allowedRoles={['SUPPLIER']}>
                <SupplierMessagesPage />
              </ProtectedRoute>
            }
          />
          <Route
            path="/supplier/settings"
            element={
              <ProtectedRoute allowedRoles={['SUPPLIER']}>
                <SupplierSettingsPage />
              </ProtectedRoute>
            }
          />

          {/* Admin Command Centre */}
          <Route
            path="/admin/dashboard"
            element={
              <ProtectedRoute allowedRoles={['ADMIN']}>
                <AdminDashboardPage />
              </ProtectedRoute>
            }
          />
          <Route
            path="/admin/verifications"
            element={
              <ProtectedRoute allowedRoles={['ADMIN']}>
                <AdminVerificationPage />
              </ProtectedRoute>
            }
          />
          <Route
            path="/admin/users"
            element={
              <ProtectedRoute allowedRoles={['ADMIN']}>
                <AdminUsersAndOpsPage />
              </ProtectedRoute>
            }
          />
          <Route
            path="/admin/billing"
            element={
              <ProtectedRoute allowedRoles={['ADMIN']}>
                <AdminBillingLedgerPage />
              </ProtectedRoute>
            }
          />
          <Route
            path="/admin/automation"
            element={
              <ProtectedRoute allowedRoles={['ADMIN']}>
                <AdminAutomationPage />
              </ProtectedRoute>
            }
          />
          <Route
            path="/admin/analytics"
            element={
              <ProtectedRoute allowedRoles={['ADMIN']}>
                <AdminAnalyticsPage />
              </ProtectedRoute>
            }
          />

          {/* Fallback */}
          <Route path="*" element={<NotFoundPage />} />
        </Routes>
      </HashRouter>
    </AuthProvider>
  );
};

export default App;
