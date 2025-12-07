/**
 * Template Routes
 * Handles template CRUD operations
 */

import { Router, Response, NextFunction } from 'express';
import { body, validationResult } from 'express-validator';
import prisma from '../lib/prisma';
import { 
  authenticate, 
  requireOrgAccess, 
  requireResourceAccess, 
  AuthRequest,
  canEdit 
} from '../middleware/auth.middleware';

const router = Router();

// =============================================================================
// DEFAULT TEMPLATE CONFIGURATION
// =============================================================================

// Default fields configuration for a new template
const defaultFieldsConfig = [
  {
    id: 'title',
    type: 'text',
    label: 'Certificate Title',
    value: 'Certificate of Completion',
    x: 50,
    y: 15,
    fontSize: 36,
    fontWeight: 'bold',
    fontFamily: 'serif',
    color: '#1F2937',
    align: 'center',
    width: 100,
  },
  {
    id: 'subtitle',
    type: 'text',
    label: 'Subtitle',
    value: 'This is to certify that',
    x: 50,
    y: 30,
    fontSize: 16,
    fontWeight: 'normal',
    fontFamily: 'serif',
    color: '#4B5563',
    align: 'center',
    width: 100,
  },
  {
    id: 'recipientName',
    type: 'text',
    label: 'Recipient Name',
    value: '{{recipientName}}',
    x: 50,
    y: 40,
    fontSize: 28,
    fontWeight: 'bold',
    fontFamily: 'serif',
    color: '#1F2937',
    align: 'center',
    width: 100,
  },
  {
    id: 'description',
    type: 'text',
    label: 'Description',
    value: 'has successfully completed',
    x: 50,
    y: 52,
    fontSize: 16,
    fontWeight: 'normal',
    fontFamily: 'serif',
    color: '#4B5563',
    align: 'center',
    width: 100,
  },
  {
    id: 'courseName',
    type: 'text',
    label: 'Course/Event Name',
    value: '{{courseName}}',
    x: 50,
    y: 60,
    fontSize: 22,
    fontWeight: 'bold',
    fontFamily: 'serif',
    color: '#1F2937',
    align: 'center',
    width: 100,
  },
  {
    id: 'date',
    type: 'text',
    label: 'Issue Date',
    value: 'Issued on {{issueDate}}',
    x: 50,
    y: 75,
    fontSize: 14,
    fontWeight: 'normal',
    fontFamily: 'serif',
    color: '#6B7280',
    align: 'center',
    width: 100,
  },
  {
    id: 'qrCode',
    type: 'qr',
    label: 'QR Code',
    x: 85,
    y: 80,
    size: 15,
  },
];

const defaultSampleData = {
  recipientName: 'John Doe',
  courseName: 'Web Development Fundamentals',
  issueDate: 'December 7, 2025',
};

// =============================================================================
// VALIDATION RULES
// =============================================================================

const templateValidation = [
  body('name').trim().notEmpty().withMessage('Template name is required'),
];

// =============================================================================
// ROUTES
// =============================================================================

/**
 * POST /organizations/:orgId/templates
 * Create a new template
 */
router.post(
  '/',
  authenticate,
  async (req: AuthRequest, res: Response, next: NextFunction): Promise<void> => {
    try {
      // Get orgId from body since this route is mounted under /organizations/:orgId/templates
      // But we're also mounting under /templates, so handle both cases
      const orgId = req.params.orgId || req.body.organizationId;
      const userId = req.user!.id;

      if (!orgId) {
        res.status(400).json({ error: 'Bad Request', message: 'Organization ID required' });
        return;
      }

      // Check org membership
      const membership = await prisma.organizationMembership.findUnique({
        where: {
          userId_organizationId: { userId, organizationId: orgId },
        },
      });

      if (!membership || !canEdit(membership.orgRole)) {
        res.status(403).json({ error: 'Forbidden', message: 'Insufficient permissions' });
        return;
      }

      // Check validation errors
      const errors = validationResult(req);
      if (!errors.isEmpty()) {
        res.status(400).json({ error: 'Validation Error', details: errors.array() });
        return;
      }

      const { 
        name, 
        description, 
        backgroundType, 
        backgroundColor, 
        backgroundImageUrl,
        fieldsConfig,
        sampleData,
      } = req.body;

      const template = await prisma.template.create({
        data: {
          organizationId: orgId,
          name,
          description,
          backgroundType: backgroundType || 'color',
          backgroundColor: backgroundColor || '#FFFFFF',
          backgroundImageUrl,
          fieldsConfig: fieldsConfig || defaultFieldsConfig,
          sampleData: sampleData || defaultSampleData,
        },
      });

      res.status(201).json({
        message: 'Template created successfully',
        template,
      });
    } catch (error) {
      next(error);
    }
  }
);

/**
 * GET /templates/:templateId
 * Get template details
 */
router.get(
  '/:templateId',
  authenticate,
  requireResourceAccess('template'),
  async (req: AuthRequest, res: Response, next: NextFunction): Promise<void> => {
    try {
      const { templateId } = req.params;

      const template = await prisma.template.findUnique({
        where: { id: templateId },
        include: {
          organization: {
            select: {
              id: true,
              name: true,
              slug: true,
            },
          },
          _count: {
            select: {
              certificates: true,
              batches: true,
            },
          },
        },
      });

      if (!template || template.isDeleted) {
        res.status(404).json({ error: 'Not Found', message: 'Template not found' });
        return;
      }

      res.json({ template });
    } catch (error) {
      next(error);
    }
  }
);

/**
 * PUT /templates/:templateId
 * Update template
 */
router.put(
  '/:templateId',
  authenticate,
  requireResourceAccess('template'),
  async (req: AuthRequest, res: Response, next: NextFunction): Promise<void> => {
    try {
      const { templateId } = req.params;
      const orgRole = req.orgMembership?.orgRole;

      if (!orgRole || !canEdit(orgRole)) {
        res.status(403).json({ error: 'Forbidden', message: 'Insufficient permissions' });
        return;
      }

      const { 
        name, 
        description, 
        backgroundType, 
        backgroundColor, 
        backgroundImageUrl,
        fieldsConfig,
        sampleData,
      } = req.body;

      const template = await prisma.template.update({
        where: { id: templateId },
        data: {
          name,
          description,
          backgroundType,
          backgroundColor,
          backgroundImageUrl,
          fieldsConfig,
          sampleData,
        },
      });

      res.json({
        message: 'Template updated successfully',
        template,
      });
    } catch (error) {
      next(error);
    }
  }
);

/**
 * DELETE /templates/:templateId
 * Soft delete template
 */
router.delete(
  '/:templateId',
  authenticate,
  requireResourceAccess('template'),
  async (req: AuthRequest, res: Response, next: NextFunction): Promise<void> => {
    try {
      const { templateId } = req.params;
      const orgRole = req.orgMembership?.orgRole;

      if (!orgRole || !canEdit(orgRole)) {
        res.status(403).json({ error: 'Forbidden', message: 'Insufficient permissions' });
        return;
      }

      // Soft delete - just mark as deleted
      await prisma.template.update({
        where: { id: templateId },
        data: { isDeleted: true },
      });

      res.json({ message: 'Template deleted successfully' });
    } catch (error) {
      next(error);
    }
  }
);

export default router;

// =============================================================================
// ORGANIZATION-SCOPED TEMPLATE ROUTES
// This is exported separately to be mounted under /organizations/:orgId/templates
// =============================================================================

export const orgTemplateRoutes = Router({ mergeParams: true });

/**
 * GET /organizations/:orgId/templates
 * List templates for an organization
 */
orgTemplateRoutes.get(
  '/',
  authenticate,
  requireOrgAccess(),
  async (req: AuthRequest, res: Response, next: NextFunction): Promise<void> => {
    try {
      const { orgId } = req.params;

      const templates = await prisma.template.findMany({
        where: { 
          organizationId: orgId,
          isDeleted: false,
        },
        include: {
          _count: {
            select: {
              certificates: true,
              batches: true,
            },
          },
        },
        orderBy: {
          updatedAt: 'desc',
        },
      });

      res.json({ templates });
    } catch (error) {
      next(error);
    }
  }
);

/**
 * POST /organizations/:orgId/templates
 * Create a new template (duplicated here for proper org scoping)
 */
orgTemplateRoutes.post(
  '/',
  authenticate,
  requireOrgAccess(['owner', 'admin', 'editor']),
  templateValidation,
  async (req: AuthRequest, res: Response, next: NextFunction): Promise<void> => {
    try {
      // Check validation errors
      const errors = validationResult(req);
      if (!errors.isEmpty()) {
        res.status(400).json({ error: 'Validation Error', details: errors.array() });
        return;
      }

      const { orgId } = req.params;
      const { 
        name, 
        description, 
        backgroundType, 
        backgroundColor, 
        backgroundImageUrl,
        fieldsConfig,
        sampleData,
      } = req.body;

      const template = await prisma.template.create({
        data: {
          organizationId: orgId,
          name,
          description,
          backgroundType: backgroundType || 'color',
          backgroundColor: backgroundColor || '#FFFFFF',
          backgroundImageUrl,
          fieldsConfig: fieldsConfig || defaultFieldsConfig,
          sampleData: sampleData || defaultSampleData,
        },
      });

      res.status(201).json({
        message: 'Template created successfully',
        template,
      });
    } catch (error) {
      next(error);
    }
  }
);
