/**
 * Organization Routes
 * Handles organization CRUD and member management
 */

import { Router, Response, NextFunction } from 'express';
import { body, validationResult } from 'express-validator';
import prisma from '../lib/prisma';
import { authenticate, requireOrgAccess, AuthRequest, canAdmin } from '../middleware/auth.middleware';
import { OrgRole } from '@prisma/client';

const router = Router();

// =============================================================================
// VALIDATION RULES
// =============================================================================

const createOrgValidation = [
  body('name').trim().notEmpty().withMessage('Organization name is required'),
  body('slug')
    .trim()
    .notEmpty()
    .matches(/^[a-z0-9-]+$/)
    .withMessage('Slug must contain only lowercase letters, numbers, and hyphens'),
];

const inviteValidation = [
  body('email').isEmail().normalizeEmail().withMessage('Valid email is required'),
  body('role').isIn(['admin', 'editor', 'viewer']).withMessage('Invalid role'),
];

// =============================================================================
// ROUTES
// =============================================================================

/**
 * POST /organizations
 * Create a new organization
 */
router.post(
  '/',
  authenticate,
  createOrgValidation,
  async (req: AuthRequest, res: Response, next: NextFunction): Promise<void> => {
    try {
      // Check validation errors
      const errors = validationResult(req);
      if (!errors.isEmpty()) {
        res.status(400).json({ error: 'Validation Error', details: errors.array() });
        return;
      }

      const userId = req.user!.id;
      const { name, slug, logoUrl, primaryColor, secondaryColor } = req.body;

      // Check if slug is already taken
      const existingOrg = await prisma.organization.findUnique({
        where: { slug },
      });

      if (existingOrg) {
        res.status(409).json({ error: 'Conflict', message: 'Organization slug already exists' });
        return;
      }

      // Create organization and add creator as owner
      const organization = await prisma.organization.create({
        data: {
          name,
          slug,
          logoUrl,
          primaryColor: primaryColor || '#3B82F6',
          secondaryColor: secondaryColor || '#10B981',
          createdById: userId,
          memberships: {
            create: {
              userId,
              orgRole: 'owner',
            },
          },
        },
        include: {
          memberships: {
            where: { userId },
          },
        },
      });

      res.status(201).json({
        message: 'Organization created successfully',
        organization: {
          ...organization,
          role: 'owner',
        },
      });
    } catch (error) {
      next(error);
    }
  }
);

/**
 * GET /organizations
 * List organizations for current user
 */
router.get(
  '/',
  authenticate,
  async (req: AuthRequest, res: Response, next: NextFunction): Promise<void> => {
    try {
      const userId = req.user!.id;

      const memberships = await prisma.organizationMembership.findMany({
        where: { userId },
        include: {
          organization: {
            include: {
              _count: {
                select: {
                  templates: true,
                  certificates: true,
                  memberships: true,
                },
              },
            },
          },
        },
        orderBy: {
          createdAt: 'desc',
        },
      });

      const organizations = memberships.map((m) => ({
        ...m.organization,
        role: m.orgRole,
        memberCount: m.organization._count.memberships,
        templateCount: m.organization._count.templates,
        certificateCount: m.organization._count.certificates,
      }));

      res.json({ organizations });
    } catch (error) {
      next(error);
    }
  }
);

/**
 * GET /organizations/:orgId
 * Get organization details
 */
router.get(
  '/:orgId',
  authenticate,
  requireOrgAccess(),
  async (req: AuthRequest, res: Response, next: NextFunction): Promise<void> => {
    try {
      const { orgId } = req.params;

      const organization = await prisma.organization.findUnique({
        where: { id: orgId },
        include: {
          _count: {
            select: {
              templates: true,
              certificates: true,
              batches: true,
              memberships: true,
            },
          },
        },
      });

      if (!organization) {
        res.status(404).json({ error: 'Not Found', message: 'Organization not found' });
        return;
      }

      res.json({
        organization: {
          ...organization,
          role: req.orgMembership?.orgRole,
        },
      });
    } catch (error) {
      next(error);
    }
  }
);

/**
 * PUT /organizations/:orgId
 * Update organization details
 */
router.put(
  '/:orgId',
  authenticate,
  requireOrgAccess(['owner', 'admin']),
  async (req: AuthRequest, res: Response, next: NextFunction): Promise<void> => {
    try {
      const { orgId } = req.params;
      const { name, logoUrl, primaryColor, secondaryColor } = req.body;

      const organization = await prisma.organization.update({
        where: { id: orgId },
        data: {
          name,
          logoUrl,
          primaryColor,
          secondaryColor,
        },
      });

      res.json({
        message: 'Organization updated successfully',
        organization,
      });
    } catch (error) {
      next(error);
    }
  }
);

/**
 * GET /organizations/:orgId/members
 * List organization members
 */
router.get(
  '/:orgId/members',
  authenticate,
  requireOrgAccess(),
  async (req: AuthRequest, res: Response, next: NextFunction): Promise<void> => {
    try {
      const { orgId } = req.params;

      const memberships = await prisma.organizationMembership.findMany({
        where: { organizationId: orgId },
        include: {
          user: {
            select: {
              id: true,
              name: true,
              email: true,
            },
          },
        },
        orderBy: {
          createdAt: 'asc',
        },
      });

      const members = memberships.map((m) => ({
        id: m.id,
        userId: m.user.id,
        name: m.user.name,
        email: m.user.email,
        role: m.orgRole,
        joinedAt: m.createdAt,
      }));

      res.json({ members });
    } catch (error) {
      next(error);
    }
  }
);

/**
 * POST /organizations/:orgId/invite
 * Invite a user to the organization
 */
router.post(
  '/:orgId/invite',
  authenticate,
  requireOrgAccess(['owner', 'admin']),
  inviteValidation,
  async (req: AuthRequest, res: Response, next: NextFunction): Promise<void> => {
    try {
      // Check validation errors
      const errors = validationResult(req);
      if (!errors.isEmpty()) {
        res.status(400).json({ error: 'Validation Error', details: errors.array() });
        return;
      }

      const { orgId } = req.params;
      const { email, role } = req.body;
      const inviterId = req.user!.id;

      // Check if user already exists and is a member
      const existingUser = await prisma.user.findUnique({
        where: { email },
        include: {
          memberships: {
            where: { organizationId: orgId },
          },
        },
      });

      if (existingUser && existingUser.memberships.length > 0) {
        res.status(409).json({ error: 'Conflict', message: 'User is already a member' });
        return;
      }

      // Check for existing pending invitation
      const existingInvitation = await prisma.invitation.findFirst({
        where: {
          email,
          organizationId: orgId,
          status: 'pending',
        },
      });

      if (existingInvitation) {
        res.status(409).json({ error: 'Conflict', message: 'Invitation already sent' });
        return;
      }

      // Create invitation
      const invitation = await prisma.invitation.create({
        data: {
          email,
          organizationId: orgId,
          role: role as OrgRole,
          invitedById: inviterId,
          expiresAt: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000), // 7 days
        },
        include: {
          organization: {
            select: {
              name: true,
            },
          },
        },
      });

      // TODO: Send invitation email
      // await emailService.sendInvitation(email, invitation);

      res.status(201).json({
        message: 'Invitation sent successfully',
        invitation: {
          id: invitation.id,
          email: invitation.email,
          role: invitation.role,
          expiresAt: invitation.expiresAt,
          organizationName: invitation.organization.name,
        },
      });
    } catch (error) {
      next(error);
    }
  }
);

/**
 * PUT /organizations/:orgId/members/:membershipId
 * Update member role
 */
router.put(
  '/:orgId/members/:membershipId',
  authenticate,
  requireOrgAccess(['owner', 'admin']),
  async (req: AuthRequest, res: Response, next: NextFunction): Promise<void> => {
    try {
      const { orgId, membershipId } = req.params;
      const { role } = req.body;
      const currentUserRole = req.orgMembership?.orgRole;

      // Get the membership to update
      const membership = await prisma.organizationMembership.findUnique({
        where: { id: membershipId },
      });

      if (!membership || membership.organizationId !== orgId) {
        res.status(404).json({ error: 'Not Found', message: 'Membership not found' });
        return;
      }

      // Prevent changing owner role unless current user is owner
      if (membership.orgRole === 'owner' && currentUserRole !== 'owner') {
        res.status(403).json({ error: 'Forbidden', message: 'Cannot modify owner role' });
        return;
      }

      // Prevent admins from making others owner
      if (role === 'owner' && currentUserRole !== 'owner') {
        res.status(403).json({ error: 'Forbidden', message: 'Only owner can transfer ownership' });
        return;
      }

      const updatedMembership = await prisma.organizationMembership.update({
        where: { id: membershipId },
        data: { orgRole: role },
        include: {
          user: {
            select: {
              id: true,
              name: true,
              email: true,
            },
          },
        },
      });

      res.json({
        message: 'Member role updated successfully',
        member: {
          id: updatedMembership.id,
          userId: updatedMembership.user.id,
          name: updatedMembership.user.name,
          email: updatedMembership.user.email,
          role: updatedMembership.orgRole,
        },
      });
    } catch (error) {
      next(error);
    }
  }
);

/**
 * DELETE /organizations/:orgId/members/:membershipId
 * Remove member from organization
 */
router.delete(
  '/:orgId/members/:membershipId',
  authenticate,
  requireOrgAccess(['owner', 'admin']),
  async (req: AuthRequest, res: Response, next: NextFunction): Promise<void> => {
    try {
      const { orgId, membershipId } = req.params;
      const currentUserId = req.user!.id;
      const currentUserRole = req.orgMembership?.orgRole;

      // Get the membership to delete
      const membership = await prisma.organizationMembership.findUnique({
        where: { id: membershipId },
      });

      if (!membership || membership.organizationId !== orgId) {
        res.status(404).json({ error: 'Not Found', message: 'Membership not found' });
        return;
      }

      // Prevent removing owner
      if (membership.orgRole === 'owner') {
        res.status(403).json({ error: 'Forbidden', message: 'Cannot remove organization owner' });
        return;
      }

      // Prevent removing self (unless leaving org voluntarily via different endpoint)
      if (membership.userId === currentUserId) {
        res.status(403).json({ error: 'Forbidden', message: 'Cannot remove yourself' });
        return;
      }

      await prisma.organizationMembership.delete({
        where: { id: membershipId },
      });

      res.json({ message: 'Member removed successfully' });
    } catch (error) {
      next(error);
    }
  }
);

export default router;
