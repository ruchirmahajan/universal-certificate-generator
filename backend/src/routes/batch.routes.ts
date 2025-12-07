/**
 * Batch Routes
 * Handles certificate batch management and CSV upload
 */

import { Router, Response, NextFunction } from 'express';
import { body, validationResult } from 'express-validator';
import multer from 'multer';
import { parse } from 'csv-parse/sync';
import prisma from '../lib/prisma';
import { 
  authenticate, 
  requireOrgAccess, 
  requireResourceAccess, 
  AuthRequest,
  canEdit 
} from '../middleware/auth.middleware';

const router = Router();

// Configure multer for CSV upload
const upload = multer({
  storage: multer.memoryStorage(),
  limits: {
    fileSize: 5 * 1024 * 1024, // 5MB limit
  },
  fileFilter: (_req, file, cb) => {
    if (file.mimetype === 'text/csv' || file.originalname.endsWith('.csv')) {
      cb(null, true);
    } else {
      cb(new Error('Only CSV files are allowed'));
    }
  },
});

// =============================================================================
// VALIDATION RULES
// =============================================================================

const batchValidation = [
  body('name').trim().notEmpty().withMessage('Batch name is required'),
  body('templateId').notEmpty().withMessage('Template ID is required'),
];

// =============================================================================
// ROUTES
// =============================================================================

/**
 * GET /batches/:batchId
 * Get batch details with recipients/certificates
 */
router.get(
  '/:batchId',
  authenticate,
  requireResourceAccess('batch'),
  async (req: AuthRequest, res: Response, next: NextFunction): Promise<void> => {
    try {
      const { batchId } = req.params;

      const batch = await prisma.certificateBatch.findUnique({
        where: { id: batchId },
        include: {
          template: {
            select: {
              id: true,
              name: true,
            },
          },
          certificates: {
            select: {
              id: true,
              certificateId: true,
              recipientName: true,
              recipientEmail: true,
              courseNameOrEvent: true,
              issueDate: true,
              verificationStatus: true,
              pdfUrl: true,
              createdAt: true,
            },
            orderBy: {
              createdAt: 'asc',
            },
          },
          _count: {
            select: {
              certificates: true,
            },
          },
        },
      });

      if (!batch) {
        res.status(404).json({ error: 'Not Found', message: 'Batch not found' });
        return;
      }

      res.json({ batch });
    } catch (error) {
      next(error);
    }
  }
);

/**
 * POST /batches/:batchId/recipients/upload
 * Upload CSV file with recipient data
 */
router.post(
  '/:batchId/recipients/upload',
  authenticate,
  requireResourceAccess('batch'),
  upload.single('file'),
  async (req: AuthRequest, res: Response, next: NextFunction): Promise<void> => {
    try {
      const { batchId } = req.params;
      const orgRole = req.orgMembership?.orgRole;

      if (!orgRole || !canEdit(orgRole)) {
        res.status(403).json({ error: 'Forbidden', message: 'Insufficient permissions' });
        return;
      }

      if (!req.file) {
        res.status(400).json({ error: 'Bad Request', message: 'CSV file is required' });
        return;
      }

      // Get batch to check status
      const batch = await prisma.certificateBatch.findUnique({
        where: { id: batchId },
      });

      if (!batch) {
        res.status(404).json({ error: 'Not Found', message: 'Batch not found' });
        return;
      }

      if (batch.status !== 'draft') {
        res.status(400).json({ 
          error: 'Bad Request', 
          message: 'Cannot upload recipients to a batch that has already been processed' 
        });
        return;
      }

      // Parse CSV
      const csvContent = req.file.buffer.toString('utf-8');
      let records: Record<string, string>[];

      try {
        records = parse(csvContent, {
          columns: true,
          skip_empty_lines: true,
          trim: true,
        });
      } catch (parseError) {
        res.status(400).json({ 
          error: 'Bad Request', 
          message: 'Invalid CSV format' 
        });
        return;
      }

      if (records.length === 0) {
        res.status(400).json({ 
          error: 'Bad Request', 
          message: 'CSV file is empty' 
        });
        return;
      }

      // Get column headers
      const columns = Object.keys(records[0]);

      // Store recipients data in batch
      await prisma.certificateBatch.update({
        where: { id: batchId },
        data: {
          recipientsData: {
            columns,
            records,
            uploadedAt: new Date().toISOString(),
          },
        },
      });

      res.json({
        message: 'CSV uploaded successfully',
        data: {
          columns,
          recordCount: records.length,
          preview: records.slice(0, 5), // Return first 5 records for preview
        },
      });
    } catch (error) {
      next(error);
    }
  }
);

/**
 * POST /batches/:batchId/recipients
 * Add recipients manually (without CSV)
 */
router.post(
  '/:batchId/recipients',
  authenticate,
  requireResourceAccess('batch'),
  async (req: AuthRequest, res: Response, next: NextFunction): Promise<void> => {
    try {
      const { batchId } = req.params;
      const { recipients, columnMapping } = req.body;
      const orgRole = req.orgMembership?.orgRole;

      if (!orgRole || !canEdit(orgRole)) {
        res.status(403).json({ error: 'Forbidden', message: 'Insufficient permissions' });
        return;
      }

      // Get batch to check status
      const batch = await prisma.certificateBatch.findUnique({
        where: { id: batchId },
      });

      if (!batch) {
        res.status(404).json({ error: 'Not Found', message: 'Batch not found' });
        return;
      }

      if (batch.status !== 'draft') {
        res.status(400).json({ 
          error: 'Bad Request', 
          message: 'Cannot add recipients to a batch that has already been processed' 
        });
        return;
      }

      // Store recipients data with mapping
      await prisma.certificateBatch.update({
        where: { id: batchId },
        data: {
          recipientsData: {
            records: recipients,
            columnMapping,
            uploadedAt: new Date().toISOString(),
          },
        },
      });

      res.json({
        message: 'Recipients added successfully',
        recipientCount: recipients.length,
      });
    } catch (error) {
      next(error);
    }
  }
);

/**
 * PUT /batches/:batchId
 * Update batch details or column mapping
 */
router.put(
  '/:batchId',
  authenticate,
  requireResourceAccess('batch'),
  async (req: AuthRequest, res: Response, next: NextFunction): Promise<void> => {
    try {
      const { batchId } = req.params;
      const { name, description, columnMapping } = req.body;
      const orgRole = req.orgMembership?.orgRole;

      if (!orgRole || !canEdit(orgRole)) {
        res.status(403).json({ error: 'Forbidden', message: 'Insufficient permissions' });
        return;
      }

      // Get existing batch
      const existingBatch = await prisma.certificateBatch.findUnique({
        where: { id: batchId },
      });

      if (!existingBatch) {
        res.status(404).json({ error: 'Not Found', message: 'Batch not found' });
        return;
      }

      // Update batch
      const updateData: Record<string, unknown> = {};
      if (name) updateData.name = name;
      if (description !== undefined) updateData.description = description;

      // If column mapping provided, update recipients data
      if (columnMapping && existingBatch.recipientsData) {
        const currentData = existingBatch.recipientsData as Record<string, unknown>;
        updateData.recipientsData = {
          ...currentData,
          columnMapping,
        };
      }

      const batch = await prisma.certificateBatch.update({
        where: { id: batchId },
        data: updateData,
      });

      res.json({
        message: 'Batch updated successfully',
        batch,
      });
    } catch (error) {
      next(error);
    }
  }
);

/**
 * DELETE /batches/:batchId
 * Delete a batch (only if in draft status)
 */
router.delete(
  '/:batchId',
  authenticate,
  requireResourceAccess('batch'),
  async (req: AuthRequest, res: Response, next: NextFunction): Promise<void> => {
    try {
      const { batchId } = req.params;
      const orgRole = req.orgMembership?.orgRole;

      if (!orgRole || !canEdit(orgRole)) {
        res.status(403).json({ error: 'Forbidden', message: 'Insufficient permissions' });
        return;
      }

      const batch = await prisma.certificateBatch.findUnique({
        where: { id: batchId },
      });

      if (!batch) {
        res.status(404).json({ error: 'Not Found', message: 'Batch not found' });
        return;
      }

      if (batch.status !== 'draft') {
        res.status(400).json({ 
          error: 'Bad Request', 
          message: 'Cannot delete a batch that has been processed' 
        });
        return;
      }

      await prisma.certificateBatch.delete({
        where: { id: batchId },
      });

      res.json({ message: 'Batch deleted successfully' });
    } catch (error) {
      next(error);
    }
  }
);

export default router;

// =============================================================================
// ORGANIZATION-SCOPED BATCH ROUTES
// =============================================================================

export const orgBatchRoutes = Router({ mergeParams: true });

/**
 * GET /organizations/:orgId/batches
 * List batches for an organization
 */
orgBatchRoutes.get(
  '/',
  authenticate,
  requireOrgAccess(),
  async (req: AuthRequest, res: Response, next: NextFunction): Promise<void> => {
    try {
      const { orgId } = req.params;
      const { status, templateId } = req.query;

      const where: Record<string, unknown> = { organizationId: orgId };
      if (status) where.status = status;
      if (templateId) where.templateId = templateId;

      const batches = await prisma.certificateBatch.findMany({
        where,
        include: {
          template: {
            select: {
              id: true,
              name: true,
            },
          },
          _count: {
            select: {
              certificates: true,
            },
          },
        },
        orderBy: {
          createdAt: 'desc',
        },
      });

      res.json({ batches });
    } catch (error) {
      next(error);
    }
  }
);

/**
 * GET /organizations/:orgId/batches/:batchId
 * Get batch details
 */
orgBatchRoutes.get(
  '/:batchId',
  authenticate,
  requireOrgAccess(),
  async (req: AuthRequest, res: Response, next: NextFunction): Promise<void> => {
    try {
      const { orgId, batchId } = req.params;

      const batch = await prisma.certificateBatch.findFirst({
        where: { 
          id: batchId,
          organizationId: orgId,
        },
        include: {
          template: {
            select: {
              id: true,
              name: true,
            },
          },
          _count: {
            select: {
              certificates: true,
            },
          },
        },
      });

      if (!batch) {
        res.status(404).json({ error: 'Not Found', message: 'Batch not found' });
        return;
      }

      res.json({ batch });
    } catch (error) {
      next(error);
    }
  }
);

/**
 * GET /organizations/:orgId/batches/:batchId/certificates
 * Get certificates for a batch
 */
orgBatchRoutes.get(
  '/:batchId/certificates',
  authenticate,
  requireOrgAccess(),
  async (req: AuthRequest, res: Response, next: NextFunction): Promise<void> => {
    try {
      const { orgId, batchId } = req.params;

      // Verify batch belongs to org
      const batch = await prisma.certificateBatch.findFirst({
        where: { 
          id: batchId,
          organizationId: orgId,
        },
      });

      if (!batch) {
        res.status(404).json({ error: 'Not Found', message: 'Batch not found' });
        return;
      }

      const certificates = await prisma.certificate.findMany({
        where: { batchId },
        orderBy: { createdAt: 'desc' },
      });

      res.json({ certificates });
    } catch (error) {
      next(error);
    }
  }
);

/**
 * POST /organizations/:orgId/batches/:batchId/generate
 * Generate certificates for a batch
 */
orgBatchRoutes.post(
  '/:batchId/generate',
  authenticate,
  requireOrgAccess(['owner', 'admin', 'editor']),
  async (req: AuthRequest, res: Response, next: NextFunction): Promise<void> => {
    try {
      const { orgId, batchId } = req.params;

      const batch = await prisma.certificateBatch.findFirst({
        where: { 
          id: batchId,
          organizationId: orgId,
        },
        include: {
          template: true,
        },
      });

      if (!batch) {
        res.status(404).json({ error: 'Not Found', message: 'Batch not found' });
        return;
      }

      if (batch.status === 'completed') {
        res.status(400).json({ error: 'Bad Request', message: 'Batch already completed' });
        return;
      }

      // Update batch status
      await prisma.certificateBatch.update({
        where: { id: batchId },
        data: { status: 'processing' },
      });

      res.json({ message: 'Certificate generation started', batchId });
    } catch (error) {
      next(error);
    }
  }
);

/**
 * POST /organizations/:orgId/batches/:batchId/send-emails
 * Send emails for batch certificates
 */
orgBatchRoutes.post(
  '/:batchId/send-emails',
  authenticate,
  requireOrgAccess(['owner', 'admin', 'editor']),
  async (req: AuthRequest, res: Response, next: NextFunction): Promise<void> => {
    try {
      const { orgId, batchId } = req.params;
      const { certificateIds } = req.body;

      const batch = await prisma.certificateBatch.findFirst({
        where: { 
          id: batchId,
          organizationId: orgId,
        },
      });

      if (!batch) {
        res.status(404).json({ error: 'Not Found', message: 'Batch not found' });
        return;
      }

      // Get certificates to send
      const whereClause: Record<string, unknown> = { batchId };
      if (certificateIds && certificateIds.length > 0) {
        whereClause.id = { in: certificateIds };
      }

      const certificates = await prisma.certificate.findMany({
        where: whereClause,
      });

      // Update email status (in real app, queue emails)
      await prisma.certificate.updateMany({
        where: whereClause,
        data: { emailStatus: 'sent' },
      });

      res.json({ 
        message: 'Emails queued for sending', 
        count: certificates.length 
      });
    } catch (error) {
      next(error);
    }
  }
);

/**
 * POST /organizations/:orgId/batches
 * Create a new batch
 */
orgBatchRoutes.post(
  '/',
  authenticate,
  requireOrgAccess(['owner', 'admin', 'editor']),
  batchValidation,
  async (req: AuthRequest, res: Response, next: NextFunction): Promise<void> => {
    try {
      // Check validation errors
      const errors = validationResult(req);
      if (!errors.isEmpty()) {
        res.status(400).json({ error: 'Validation Error', details: errors.array() });
        return;
      }

      const { orgId } = req.params;
      const { name, description, templateId } = req.body;

      // Verify template exists and belongs to org
      const template = await prisma.template.findFirst({
        where: {
          id: templateId,
          organizationId: orgId,
          isDeleted: false,
        },
      });

      if (!template) {
        res.status(404).json({ error: 'Not Found', message: 'Template not found' });
        return;
      }

      const batch = await prisma.certificateBatch.create({
        data: {
          organizationId: orgId,
          templateId,
          name,
          description,
          status: 'draft',
        },
        include: {
          template: {
            select: {
              id: true,
              name: true,
            },
          },
        },
      });

      res.status(201).json({
        message: 'Batch created successfully',
        batch,
      });
    } catch (error) {
      next(error);
    }
  }
);
