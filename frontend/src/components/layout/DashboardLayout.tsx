/**
 * DashboardLayout Component
 * Main layout with sidebar, topbar, and organization switcher
 */

import React, { useState } from 'react';
import { Link, useLocation, Outlet, useNavigate } from 'react-router-dom';
import clsx from 'clsx';
import {
  LayoutDashboard,
  FileText,
  FolderOpen,
  Award,
  Settings,
  LogOut,
  Menu,
  X,
  ChevronDown,
  Plus,
  Building2,
  Users,
} from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { useOrg } from '../../context/OrgContext';
import Dropdown from '../ui/Dropdown';

// Navigation items for the sidebar
const navItems = [
  { href: '/dashboard', label: 'Dashboard', icon: LayoutDashboard },
  { href: '/templates', label: 'Templates', icon: FileText },
  { href: '/batches', label: 'Batches', icon: FolderOpen },
  { href: '/certificates', label: 'Certificates', icon: Award },
  { href: '/settings', label: 'Settings', icon: Settings },
];

const DashboardLayout: React.FC = () => {
  const { user, logout } = useAuth();
  const { currentOrg, organizations, setCurrentOrg } = useOrg();
  const location = useLocation();
  const navigate = useNavigate();
  const [sidebarOpen, setSidebarOpen] = useState(false);

  const handleLogout = () => {
    logout();
    navigate('/login');
  };

  const handleOrgChange = (orgId: string) => {
    const org = organizations.find((o) => o.id === orgId);
    if (org) {
      setCurrentOrg(org);
    }
  };

  return (
    <div className="min-h-screen bg-gray-100">
      {/* Mobile sidebar backdrop */}
      {sidebarOpen && (
        <div
          className="fixed inset-0 bg-black/50 z-40 lg:hidden"
          onClick={() => setSidebarOpen(false)}
        />
      )}

      {/* Sidebar */}
      <aside
        className={clsx(
          'fixed inset-y-0 left-0 z-50 w-64 bg-white shadow-lg transform transition-transform duration-200 ease-in-out lg:translate-x-0 lg:static lg:inset-0',
          sidebarOpen ? 'translate-x-0' : '-translate-x-full'
        )}
      >
        {/* Sidebar header */}
        <div className="flex items-center justify-between h-16 px-4 border-b border-gray-200">
          <Link to="/dashboard" className="flex items-center space-x-2">
            <Award className="h-8 w-8 text-primary-600" />
            <span className="text-lg font-bold text-gray-900">CertGen</span>
          </Link>
          <button
            className="lg:hidden text-gray-500 hover:text-gray-700"
            onClick={() => setSidebarOpen(false)}
          >
            <X className="h-6 w-6" />
          </button>
        </div>

        {/* Organization selector */}
        {organizations.length > 0 && (
          <div className="p-4 border-b border-gray-200">
            <label className="block text-xs font-medium text-gray-500 uppercase mb-2">
              Organization
            </label>
            <Dropdown
              trigger={
                <button className="w-full flex items-center justify-between px-3 py-2 text-sm font-medium text-gray-700 bg-gray-50 rounded-lg hover:bg-gray-100 transition-colors">
                  <div className="flex items-center">
                    <Building2 className="h-4 w-4 mr-2 text-gray-400" />
                    <span className="truncate">{currentOrg?.name || 'Select org'}</span>
                  </div>
                  <ChevronDown className="h-4 w-4 text-gray-400" />
                </button>
              }
              items={[
                ...organizations.map((org) => ({
                  label: org.name,
                  onClick: () => handleOrgChange(org.id),
                  icon: <Building2 className="h-4 w-4" />,
                })),
                {
                  label: 'Create Organization',
                  onClick: () => navigate('/org/new'),
                  icon: <Plus className="h-4 w-4" />,
                },
              ]}
            />
          </div>
        )}

        {/* Navigation */}
        <nav className="flex-1 p-4 space-y-1">
          {navItems.map((item) => {
            const Icon = item.icon;
            const isActive = location.pathname === item.href || 
              (item.href !== '/dashboard' && location.pathname.startsWith(item.href));

            return (
              <Link
                key={item.href}
                to={item.href}
                onClick={() => setSidebarOpen(false)}
                className={clsx(
                  'flex items-center px-3 py-2 rounded-lg text-sm font-medium transition-colors',
                  isActive
                    ? 'bg-primary-50 text-primary-700'
                    : 'text-gray-600 hover:bg-gray-50 hover:text-gray-900'
                )}
              >
                <Icon className={clsx('h-5 w-5 mr-3', isActive ? 'text-primary-600' : 'text-gray-400')} />
                {item.label}
              </Link>
            );
          })}
        </nav>

        {/* User section */}
        <div className="p-4 border-t border-gray-200">
          <div className="flex items-center space-x-3 mb-3">
            <div className="h-8 w-8 rounded-full bg-primary-100 flex items-center justify-center">
              <span className="text-sm font-medium text-primary-700">
                {user?.name?.charAt(0).toUpperCase()}
              </span>
            </div>
            <div className="flex-1 min-w-0">
              <p className="text-sm font-medium text-gray-900 truncate">{user?.name}</p>
              <p className="text-xs text-gray-500 truncate">{user?.email}</p>
            </div>
          </div>
          <button
            onClick={handleLogout}
            className="flex items-center w-full px-3 py-2 text-sm font-medium text-gray-600 hover:bg-gray-50 hover:text-gray-900 rounded-lg transition-colors"
          >
            <LogOut className="h-5 w-5 mr-3 text-gray-400" />
            Sign out
          </button>
        </div>
      </aside>

      {/* Main content */}
      <div className="lg:pl-64">
        {/* Top bar */}
        <header className="sticky top-0 z-30 bg-white shadow-sm">
          <div className="flex items-center justify-between h-16 px-4">
            <button
              className="lg:hidden text-gray-500 hover:text-gray-700"
              onClick={() => setSidebarOpen(true)}
            >
              <Menu className="h-6 w-6" />
            </button>

            {/* Page title placeholder - can be enhanced with context */}
            <div className="flex-1" />

            {/* Right side actions */}
            <div className="flex items-center space-x-4">
              {currentOrg && (
                <Link
                  to="/settings"
                  className="flex items-center text-sm text-gray-600 hover:text-gray-900"
                >
                  <Users className="h-4 w-4 mr-1" />
                  <span className="hidden sm:inline">Team</span>
                </Link>
              )}
            </div>
          </div>
        </header>

        {/* Page content */}
        <main className="p-4 lg:p-8">
          <Outlet />
        </main>
      </div>
    </div>
  );
};

export default DashboardLayout;
