/**
 * Organization Context
 * Manages current organization selection and related state
 */

import React, { createContext, useContext, useState, useEffect, useCallback, ReactNode } from 'react';
import { Organization } from '../types';
import { organizationApi } from '../services/api';
import { useAuth } from './AuthContext';

// =============================================================================
// TYPES
// =============================================================================

interface OrgContextType {
  organizations: Organization[];
  currentOrg: Organization | null;
  isLoading: boolean;
  setCurrentOrg: (org: Organization | null) => void;
  refreshOrganizations: () => Promise<void>;
  createOrganization: (data: { name: string; slug: string }) => Promise<Organization>;
}

// =============================================================================
// CONTEXT
// =============================================================================

const OrgContext = createContext<OrgContextType | undefined>(undefined);

// =============================================================================
// PROVIDER
// =============================================================================

interface OrgProviderProps {
  children: ReactNode;
}

export const OrgProvider: React.FC<OrgProviderProps> = ({ children }) => {
  const { isAuthenticated, isLoading: authLoading } = useAuth();
  const [organizations, setOrganizations] = useState<Organization[]>([]);
  const [currentOrg, setCurrentOrg] = useState<Organization | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const fetchedRef = React.useRef(false);

  /**
   * Fetch organizations from API
   */
  const refreshOrganizations = useCallback(async (force = false) => {
    if (!isAuthenticated) {
      setOrganizations([]);
      setCurrentOrg(null);
      fetchedRef.current = false;
      return;
    }

    // Prevent duplicate fetches unless forced
    if (fetchedRef.current && !force) {
      return;
    }

    try {
      setIsLoading(true);
      fetchedRef.current = true;
      const response = await organizationApi.list();
      const orgs = response.data.organizations as Organization[];
      setOrganizations(orgs);

      // Restore previously selected org or select first one
      const savedOrgId = localStorage.getItem('currentOrgId');
      const savedOrg = orgs.find((o: Organization) => o.id === savedOrgId);
      
      if (savedOrg) {
        setCurrentOrg(savedOrg);
      } else if (orgs.length > 0) {
        setCurrentOrg(orgs[0]);
        localStorage.setItem('currentOrgId', orgs[0].id);
      }
    } catch (error) {
      console.error('Failed to fetch organizations:', error);
      setOrganizations([]);
      fetchedRef.current = false;
    } finally {
      setIsLoading(false);
    }
  }, [isAuthenticated]);

  /**
   * Fetch organizations when auth state changes
   */
  useEffect(() => {
    if (!authLoading && isAuthenticated) {
      refreshOrganizations();
    } else if (!authLoading && !isAuthenticated) {
      fetchedRef.current = false;
    }
  }, [authLoading, isAuthenticated, refreshOrganizations]);

  /**
   * Save current org to localStorage when it changes
   */
  useEffect(() => {
    if (currentOrg) {
      localStorage.setItem('currentOrgId', currentOrg.id);
    }
  }, [currentOrg]);

  /**
   * Create a new organization
   */
  const createOrganization = async (data: { name: string; slug: string }): Promise<Organization> => {
    const response = await organizationApi.create(data);
    const newOrg = response.data.organization as Organization;
    
    // Add to list and select it
    setOrganizations((prev) => [...prev, newOrg]);
    setCurrentOrg(newOrg);
    
    return newOrg;
  };

  const value: OrgContextType = {
    organizations,
    currentOrg,
    isLoading: authLoading || isLoading,
    setCurrentOrg,
    refreshOrganizations: () => refreshOrganizations(true),
    createOrganization,
  };

  return (
    <OrgContext.Provider value={value}>
      {children}
    </OrgContext.Provider>
  );
};

// =============================================================================
// HOOK
// =============================================================================

export const useOrg = (): OrgContextType => {
  const context = useContext(OrgContext);
  if (context === undefined) {
    throw new Error('useOrg must be used within an OrgProvider');
  }
  return context;
};
