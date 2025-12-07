/**
 * AuthLayout Component
 * Layout for authentication pages (login, register)
 */

import React from 'react';
import { Link, Outlet } from 'react-router-dom';
import { Award } from 'lucide-react';

const AuthLayout: React.FC = () => {
  return (
    <div className="min-h-screen bg-gradient-to-br from-primary-50 to-secondary-50 flex flex-col justify-center py-12 sm:px-6 lg:px-8">
      {/* Logo and title */}
      <div className="sm:mx-auto sm:w-full sm:max-w-md">
        <Link to="/" className="flex items-center justify-center space-x-2">
          <Award className="h-12 w-12 text-primary-600" />
          <span className="text-2xl font-bold text-gray-900">CertGen</span>
        </Link>
        <h2 className="mt-4 text-center text-sm text-gray-600">
          Universal Certificate Generator
        </h2>
      </div>

      {/* Form container */}
      <div className="mt-8 sm:mx-auto sm:w-full sm:max-w-md">
        <div className="bg-white py-8 px-4 shadow-xl sm:rounded-lg sm:px-10">
          <Outlet />
        </div>
      </div>

      {/* Footer */}
      <div className="mt-8 text-center text-sm text-gray-500">
        <p>
          &copy; {new Date().getFullYear()} CertGen. All rights reserved.
        </p>
      </div>
    </div>
  );
};

export default AuthLayout;
