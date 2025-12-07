/**
 * Main App Component
 * Defines routing and app structure
 */

import React from 'react';
import { Routes, Route, Navigate } from 'react-router-dom';
import { useAuth } from './context/AuthContext';
import { useOrg } from './context/OrgContext';

// Layouts
import { DashboardLayout, AuthLayout } from './components/layout';

// Pages
import {
  LoginPage,
  RegisterPage,
  DashboardPage,
  TemplatesPage,
  TemplateDesignerPage,
  BatchesPage,
  BatchDetailPage,
  CreateBatchPage,
  CertificatesPage,
  SettingsPage,
  VerifyPage,
  CreateOrgPage,
} from './pages';

// UI Components
import { LoadingSpinner } from './components/ui';

// =============================================================================
// PROTECTED ROUTE WRAPPER
// =============================================================================

interface ProtectedRouteProps {
  children: React.ReactNode;
}

const ProtectedRoute: React.FC<ProtectedRouteProps> = ({ children }) => {
  const { isAuthenticated, isLoading } = useAuth();
  const { currentOrg, organizations, isLoading: orgLoading } = useOrg();

  if (isLoading || orgLoading) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <LoadingSpinner size="lg" />
      </div>
    );
  }

  if (!isAuthenticated) {
    return <Navigate to="/login" replace />;
  }

  // If user has no organizations, redirect to create one
  if (organizations.length === 0) {
    return <Navigate to="/org/new" replace />;
  }

  // If no current org selected, this shouldn't happen but handle it
  if (!currentOrg) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <LoadingSpinner size="lg" />
      </div>
    );
  }

  return <>{children}</>;
};

// =============================================================================
// AUTH REQUIRED ROUTE (no org required)
// =============================================================================

interface AuthRequiredRouteProps {
  children: React.ReactNode;
}

const AuthRequiredRoute: React.FC<AuthRequiredRouteProps> = ({ children }) => {
  const { isAuthenticated, isLoading } = useAuth();

  if (isLoading) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <LoadingSpinner size="lg" />
      </div>
    );
  }

  if (!isAuthenticated) {
    return <Navigate to="/login" replace />;
  }

  return <>{children}</>;
};

// =============================================================================
// PUBLIC ROUTE WRAPPER (redirect if already logged in)
// =============================================================================

interface PublicRouteProps {
  children: React.ReactNode;
}

const PublicRoute: React.FC<PublicRouteProps> = ({ children }) => {
  const { isAuthenticated, isLoading } = useAuth();

  if (isLoading) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <LoadingSpinner size="lg" />
      </div>
    );
  }

  if (isAuthenticated) {
    return <Navigate to="/" replace />;
  }

  return <>{children}</>;
};

// =============================================================================
// APP COMPONENT
// =============================================================================

function App() {
  return (
    <Routes>
      {/* Auth Routes with AuthLayout */}
      <Route element={<PublicRoute><AuthLayout /></PublicRoute>}>
        <Route path="/login" element={<LoginPage />} />
        <Route path="/register" element={<RegisterPage />} />
      </Route>

      {/* Public Verification Page */}
      <Route path="/verify/:certificateId" element={<VerifyPage />} />

      {/* Create Organization (requires auth but no org) */}
      <Route path="/org/new" element={<AuthRequiredRoute><CreateOrgPage /></AuthRequiredRoute>} />

      {/* Protected Dashboard Routes */}
      <Route
        element={
          <ProtectedRoute>
            <DashboardLayout />
          </ProtectedRoute>
        }
      >
        <Route path="/" element={<Navigate to="/dashboard" replace />} />
        <Route path="/dashboard" element={<DashboardPage />} />
        
        {/* Templates */}
        <Route path="/templates" element={<TemplatesPage />} />
        <Route path="/templates/new" element={<TemplateDesignerPage />} />
        <Route path="/templates/:id" element={<TemplateDesignerPage />} />
        
        {/* Batches */}
        <Route path="/batches" element={<BatchesPage />} />
        <Route path="/batches/new" element={<CreateBatchPage />} />
        <Route path="/batches/:id" element={<BatchDetailPage />} />
        
        {/* Certificates */}
        <Route path="/certificates" element={<CertificatesPage />} />
        
        {/* Settings */}
        <Route path="/settings" element={<SettingsPage />} />
      </Route>

      {/* 404 Catch-all - redirect to login if not authenticated */}
      <Route path="*" element={<CatchAllRoute />} />
    </Routes>
  );
}

// Catch-all route component that checks auth
const CatchAllRoute: React.FC = () => {
  const { isAuthenticated, isLoading } = useAuth();
  
  if (isLoading) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <LoadingSpinner size="lg" />
      </div>
    );
  }
  
  if (!isAuthenticated) {
    return <Navigate to="/login" replace />;
  }
  
  return <Navigate to="/dashboard" replace />;
};

export default App;
