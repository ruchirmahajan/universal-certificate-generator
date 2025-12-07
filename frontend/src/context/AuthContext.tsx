/**
 * Authentication Context
 * Provides global auth state and methods
 */

import React, { createContext, useContext, useState, useEffect, useCallback, ReactNode } from 'react';
import { User, AuthResponse } from '../types';
import { authApi, setTokens, clearTokens, loadTokens, getAccessToken } from '../services/api';

// =============================================================================
// TYPES
// =============================================================================

interface AuthContextType {
  user: User | null;
  isLoading: boolean;
  isAuthenticated: boolean;
  login: (email: string, password: string) => Promise<AuthResponse>;
  register: (name: string, email: string, password: string) => Promise<AuthResponse>;
  logout: () => void;
  refreshUser: () => Promise<void>;
}

// =============================================================================
// CONTEXT
// =============================================================================

const AuthContext = createContext<AuthContextType | undefined>(undefined);

// =============================================================================
// PROVIDER
// =============================================================================

interface AuthProviderProps {
  children: ReactNode;
}

export const AuthProvider: React.FC<AuthProviderProps> = ({ children }) => {
  const [user, setUser] = useState<User | null>(null);
  const [isLoading, setIsLoading] = useState(true);

  /**
   * Fetch current user from API
   */
  const refreshUser = useCallback(async () => {
    try {
      loadTokens();
      const token = getAccessToken();
      
      if (!token) {
        setUser(null);
        setIsLoading(false);
        return;
      }

      const response = await authApi.me();
      setUser(response.data.user);
    } catch (error) {
      console.error('Failed to refresh user:', error);
      clearTokens();
      setUser(null);
    } finally {
      setIsLoading(false);
    }
  }, []);

  /**
   * Initialize auth state on mount
   */
  useEffect(() => {
    refreshUser();
  }, [refreshUser]);

  /**
   * Login user
   */
  const login = async (email: string, password: string): Promise<AuthResponse> => {
    const response = await authApi.login({ email, password });
    const data = response.data as AuthResponse;
    
    setTokens(data.accessToken, data.refreshToken);
    setUser(data.user);
    
    return data;
  };

  /**
   * Register new user
   */
  const register = async (name: string, email: string, password: string): Promise<AuthResponse> => {
    const response = await authApi.register({ name, email, password });
    const data = response.data as AuthResponse;
    
    setTokens(data.accessToken, data.refreshToken);
    setUser(data.user);
    
    return data;
  };

  /**
   * Logout user
   */
  const logout = () => {
    clearTokens();
    setUser(null);
  };

  const value: AuthContextType = {
    user,
    isLoading,
    isAuthenticated: !!user,
    login,
    register,
    logout,
    refreshUser,
  };

  return (
    <AuthContext.Provider value={value}>
      {children}
    </AuthContext.Provider>
  );
};

// =============================================================================
// HOOK
// =============================================================================

export const useAuth = (): AuthContextType => {
  const context = useContext(AuthContext);
  if (context === undefined) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return context;
};
