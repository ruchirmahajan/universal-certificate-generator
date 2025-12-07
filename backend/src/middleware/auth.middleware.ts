/**
 * Authentication Middleware
 * Verifies JWT tokens and attaches user info to request
 */

import { Request, Response, NextFunction } from 'express';
import jwt from 'jsonwebtoken';
import prisma from '../lib/prisma';
import { OrgRole } from '@prisma/client';

// Extend Express Request type to include user info
export interface AuthRequest extends Request {
  user?: {
    id: string;
    email: string;
    name: string;
    role: string;
  };
  orgMembership?: {
    orgRole: OrgRole;
    organizationId: string;
  };
}

// JWT payload structure
interface JWTPayload {
  userId: string;
  email: string;
}

/**
 * Middleware to authenticate requests using JWT access token
 */
export const authenticate = async (
  req: AuthRequest,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    // Get token from Authorization header
    const authHeader = req.headers.authorization;
    if (!authHeader || !authHeader.startsWith('Bearer ')) {
      res.status(401).json({ error: 'Unauthorized', message: 'No token provided' });
      return;
    }

    const token = authHeader.split(' ')[1];
    
    // Verify token
    const decoded = jwt.verify(
      token,
      process.env.JWT_ACCESS_SECRET || 'default-secret'
    ) as JWTPayload;

    // Fetch user from database
    const user = await prisma.user.findUnique({
      where: { id: decoded.userId },
      select: {
        id: true,
        email: true,
        name: true,
        role: true,
      },
    });

    if (!user) {
      res.status(401).json({ error: 'Unauthorized', message: 'User not found' });
      return;
    }

    // Attach user to request
    req.user = user;
    next();
  } catch (error) {
    if (error instanceof jwt.TokenExpiredError) {
      res.status(401).json({ error: 'Unauthorized', message: 'Token expired' });
      return;
    }
    if (error instanceof jwt.JsonWebTokenError) {
      res.status(401).json({ error: 'Unauthorized', message: 'Invalid token' });
      return;
    }
    next(error);
  }
};

/**
 * Middleware to check organization membership and role
 * Must be used after authenticate middleware
 * @param allowedRoles - Array of allowed roles for the endpoint
 */
export const requireOrgAccess = (allowedRoles: OrgRole[] = []) => {
  return async (
    req: AuthRequest,
    res: Response,
    next: NextFunction
  ): Promise<void> => {
    try {
      const userId = req.user?.id;
      const orgId = req.params.orgId || req.body.organizationId;

      if (!userId) {
        res.status(401).json({ error: 'Unauthorized', message: 'User not authenticated' });
        return;
      }

      if (!orgId) {
        res.status(400).json({ error: 'Bad Request', message: 'Organization ID required' });
        return;
      }

      // Check organization membership
      const membership = await prisma.organizationMembership.findUnique({
        where: {
          userId_organizationId: {
            userId,
            organizationId: orgId,
          },
        },
      });

      if (!membership) {
        res.status(403).json({ error: 'Forbidden', message: 'Not a member of this organization' });
        return;
      }

      // Check role if specific roles are required
      if (allowedRoles.length > 0 && !allowedRoles.includes(membership.orgRole)) {
        res.status(403).json({ 
          error: 'Forbidden', 
          message: `Insufficient permissions. Required roles: ${allowedRoles.join(', ')}` 
        });
        return;
      }

      // Attach membership info to request
      req.orgMembership = {
        orgRole: membership.orgRole,
        organizationId: orgId,
      };

      next();
    } catch (error) {
      next(error);
    }
  };
};

/**
 * Middleware for endpoints that need organization access from a related entity
 * (e.g., accessing a template that belongs to an org)
 */
export const requireResourceAccess = (resourceType: 'template' | 'batch' | 'certificate') => {
  return async (
    req: AuthRequest,
    res: Response,
    next: NextFunction
  ): Promise<void> => {
    try {
      const userId = req.user?.id;
      const resourceId = req.params.templateId || req.params.batchId || req.params.certificateId;

      if (!userId) {
        res.status(401).json({ error: 'Unauthorized', message: 'User not authenticated' });
        return;
      }

      if (!resourceId) {
        res.status(400).json({ error: 'Bad Request', message: `${resourceType} ID required` });
        return;
      }

      // Get organization ID from the resource
      let organizationId: string | null = null;

      switch (resourceType) {
        case 'template': {
          const template = await prisma.template.findUnique({
            where: { id: resourceId },
            select: { organizationId: true },
          });
          organizationId = template?.organizationId || null;
          break;
        }
        case 'batch': {
          const batch = await prisma.certificateBatch.findUnique({
            where: { id: resourceId },
            select: { organizationId: true },
          });
          organizationId = batch?.organizationId || null;
          break;
        }
        case 'certificate': {
          const certificate = await prisma.certificate.findFirst({
            where: { 
              OR: [
                { id: resourceId },
                { certificateId: resourceId },
              ]
            },
            select: { organizationId: true },
          });
          organizationId = certificate?.organizationId || null;
          break;
        }
      }

      if (!organizationId) {
        res.status(404).json({ error: 'Not Found', message: `${resourceType} not found` });
        return;
      }

      // Check organization membership
      const membership = await prisma.organizationMembership.findUnique({
        where: {
          userId_organizationId: {
            userId,
            organizationId,
          },
        },
      });

      if (!membership) {
        res.status(403).json({ error: 'Forbidden', message: 'Not a member of this organization' });
        return;
      }

      // Attach membership info to request
      req.orgMembership = {
        orgRole: membership.orgRole,
        organizationId,
      };

      next();
    } catch (error) {
      next(error);
    }
  };
};

/**
 * Helper to check if user has edit permissions (owner, admin, or editor)
 */
export const canEdit = (role: OrgRole): boolean => {
  return ['owner', 'admin', 'editor'].includes(role);
};

/**
 * Helper to check if user has admin permissions (owner or admin)
 */
export const canAdmin = (role: OrgRole): boolean => {
  return ['owner', 'admin'].includes(role);
};
