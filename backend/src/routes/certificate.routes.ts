/**
 * Certificate Routes
 * Handles certificate generation, retrieval, and email sending
 */

import { Router, Response, NextFunction } from 'express';
import path from 'path';
import prisma from '../lib/prisma';
import { 
  authenticate, 
  requireOrgAccess, 
  requireResourceAccess, 
  AuthRequest,
  canEdit 
} from '../middleware/auth.middleware';
import { 
  generateCertificatePDF, 
  savePDFToStorage, 
  generateCertificateId,
  FieldConfig,
  RecipientData
} from '../services/pdf.service';
import { sendCertificateEmail } from '../services/email.service';

const router = Router();

// =============================================================================
// HELPER TYPES
// =============================================================================

interface RecipientRecord {
  [key: string]: string;
}

interface RecipientsData {
  records: RecipientRecord[];
  columnMapping?: {
    recipientName?: string;
    recipientEmail?: string;
    courseName?: string;
    [key: string]: string | undefined;
  };
}

// =============================================================================
// ROUTES
// =============================================================================

/**
 * GET /certificates/:certificateId
 * Get certificate details by ID or public certificateId
 */
router.get(
  '/:certificateId',
  authenticate,
  async (req: AuthRequest, res: Response, next: NextFunction): Promise<void> => {
    try {
      const { certificateId } = req.params;
      const userId = req.user!.id;

      // Find certificate by ID or public certificateId
      const certificate = await prisma.certificate.findFirst({
        where: {
          OR: [
            { id: certificateId },
            { certificateId: certificateId },
          ],
        },
        include: {
          template: {
            select: {
              id: true,
              name: true,
            },
          },
          organization: {
            select: {
              id: true,
              name: true,
              slug: true,
            },
          },
          batch: {
            select: {
              id: true,
              name: true,
            },
          },
          emailLogs: {
            orderBy: { createdAt: 'desc' },
            take: 5,
          },
        },
      });

      if (!certificate) {
        res.status(404).json({ error: 'Not Found', message: 'Certificate not found' });
        return;
      }

      // Check user has access to this certificate's organization
      const membership = await prisma.organizationMembership.findUnique({
        where: {
          userId_organizationId: {
            userId,
            organizationId: certificate.organizationId,
          },
        },
      });

      if (!membership) {
        res.status(403).json({ error: 'Forbidden', message: 'Access denied' });
        return;
      }

      res.json({ certificate });
    } catch (error) {
      next(error);
    }
  }
);

/**
 * POST /certificates/:certificateId/send
 * Send certificate email
 */
router.post(
  '/:certificateId/send',
  authenticate,
  requireResourceAccess('certificate'),
  async (req: AuthRequest, res: Response, next: NextFunction): Promise<void> => {
    try {
      const { certificateId } = req.params;
      const orgRole = req.orgMembership?.orgRole;

      if (!orgRole || !canEdit(orgRole)) {
        res.status(403).json({ error: 'Forbidden', message: 'Insufficient permissions' });
        return;
      }

      // Get certificate with org details
      const certificate = await prisma.certificate.findFirst({
        where: {
          OR: [
            { id: certificateId },
            { certificateId: certificateId },
          ],
        },
        include: {
          organization: true,
        },
      });

      if (!certificate) {
        res.status(404).json({ error: 'Not Found', message: 'Certificate not found' });
        return;
      }

      // Send email
      const verificationUrl = `${process.env.APP_URL}/verify/${certificate.certificateId}`;
      
      const emailLog = await sendCertificateEmail({
        recipientEmail: certificate.recipientEmail,
        recipientName: certificate.recipientName,
        certificateName: certificate.courseNameOrEvent,
        organizationName: certificate.organization.name,
        certificateId: certificate.certificateId,
        verificationUrl,
        pdfPath: certificate.pdfUrl 
          ? path.join(__dirname, '../..', certificate.pdfUrl) 
          : undefined,
      }, certificate.id);

      res.json({
        message: 'Email sent successfully',
        emailLog,
      });
    } catch (error) {
      next(error);
    }
  }
);

/**
 * PUT /certificates/:certificateId/status
 * Update certificate verification status (revoke/reactivate)
 */
router.put(
  '/:certificateId/status',
  authenticate,
  requireResourceAccess('certificate'),
  async (req: AuthRequest, res: Response, next: NextFunction): Promise<void> => {
    try {
      const { certificateId } = req.params;
      const { status } = req.body;
      const orgRole = req.orgMembership?.orgRole;

      if (!orgRole || !canEdit(orgRole)) {
        res.status(403).json({ error: 'Forbidden', message: 'Insufficient permissions' });
        return;
      }

      if (!['active', 'revoked', 'expired'].includes(status)) {
        res.status(400).json({ error: 'Bad Request', message: 'Invalid status' });
        return;
      }

      const certificate = await prisma.certificate.update({
        where: { id: certificateId },
        data: { verificationStatus: status },
      });

      res.json({
        message: 'Certificate status updated',
        certificate,
      });
    } catch (error) {
      next(error);
    }
  }
);

export default router;

// =============================================================================
// ORGANIZATION-SCOPED CERTIFICATE ROUTES
// =============================================================================

export const orgCertificateRoutes = Router({ mergeParams: true });

/**
 * GET /organizations/:orgId/certificates
 * List certificates for an organization with filters
 */
orgCertificateRoutes.get(
  '/',
  authenticate,
  requireOrgAccess(),
  async (req: AuthRequest, res: Response, next: NextFunction): Promise<void> => {
    try {
      const { orgId } = req.params;
      const { 
        templateId, 
        status, 
        startDate, 
        endDate, 
        search,
        page = '1',
        limit = '20',
      } = req.query;

      // Build filter conditions
      const where: Record<string, unknown> = { organizationId: orgId };
      
      if (templateId) where.templateId = templateId;
      if (status) where.verificationStatus = status;
      if (search) {
        where.OR = [
          { recipientName: { contains: search, mode: 'insensitive' } },
          { recipientEmail: { contains: search, mode: 'insensitive' } },
          { certificateId: { contains: search, mode: 'insensitive' } },
        ];
      }
      if (startDate || endDate) {
        where.issueDate = {};
        if (startDate) (where.issueDate as Record<string, unknown>).gte = new Date(startDate as string);
        if (endDate) (where.issueDate as Record<string, unknown>).lte = new Date(endDate as string);
      }

      // Pagination
      const pageNum = parseInt(page as string) || 1;
      const limitNum = parseInt(limit as string) || 20;
      const skip = (pageNum - 1) * limitNum;

      // Get certificates with count
      const [certificates, total] = await Promise.all([
        prisma.certificate.findMany({
          where,
          include: {
            template: {
              select: {
                id: true,
                name: true,
              },
            },
            batch: {
              select: {
                id: true,
                name: true,
              },
            },
          },
          orderBy: { createdAt: 'desc' },
          skip,
          take: limitNum,
        }),
        prisma.certificate.count({ where }),
      ]);

      res.json({
        certificates,
        pagination: {
          page: pageNum,
          limit: limitNum,
          total,
          totalPages: Math.ceil(total / limitNum),
        },
      });
    } catch (error) {
      next(error);
    }
  }
);

// =============================================================================
// BATCH GENERATION ROUTES (mounted under /batches)
// =============================================================================

export const batchGenerationRoutes = Router({ mergeParams: true });

/**
 * POST /batches/:batchId/generate
 * Generate certificates for all recipients in a batch
 */
batchGenerationRoutes.post(
  '/generate',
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

      // Get batch with template and org info
      const batch = await prisma.certificateBatch.findUnique({
        where: { id: batchId },
        include: {
          template: true,
          organization: true,
        },
      });

      if (!batch) {
        res.status(404).json({ error: 'Not Found', message: 'Batch not found' });
        return;
      }

      if (batch.status !== 'draft') {
        res.status(400).json({ 
          error: 'Bad Request', 
          message: 'Batch has already been processed' 
        });
        return;
      }

      const recipientsData = batch.recipientsData as RecipientsData | null;
      if (!recipientsData || !recipientsData.records || recipientsData.records.length === 0) {
        res.status(400).json({ 
          error: 'Bad Request', 
          message: 'No recipients data found. Please upload a CSV first.' 
        });
        return;
      }

      // Update batch status to generating
      await prisma.certificateBatch.update({
        where: { id: batchId },
        data: { status: 'generating' },
      });

      // Start generation process
      const results = {
        success: 0,
        failed: 0,
        certificates: [] as Array<{ id: string; certificateId: string; recipientName: string }>,
        errors: [] as Array<{ recipient: string; error: string }>,
      };

      const columnMapping = recipientsData.columnMapping || {
        recipientName: 'recipientName',
        recipientEmail: 'recipientEmail',
        courseName: 'courseName',
      };

      for (const record of recipientsData.records) {
        try {
          // Map columns to recipient data
          const recipientName = record[columnMapping.recipientName || 'recipientName'] || '';
          const recipientEmail = record[columnMapping.recipientEmail || 'recipientEmail'] || '';
          const courseName = record[columnMapping.courseName || 'courseName'] || batch.name;

          if (!recipientName || !recipientEmail) {
            results.failed++;
            results.errors.push({
              recipient: recipientEmail || 'Unknown',
              error: 'Missing required fields (name or email)',
            });
            continue;
          }

          // Generate unique certificate ID
          const certId = generateCertificateId(batch.organization.slug);
          const verificationUrl = `${process.env.APP_URL || 'http://localhost:5173'}/verify/${certId}`;

          // Generate PDF
          const pdfBuffer = await generateCertificatePDF({
            template: {
              backgroundType: batch.template.backgroundType,
              backgroundColor: batch.template.backgroundColor,
              backgroundImageUrl: batch.template.backgroundImageUrl || undefined,
              fieldsConfig: batch.template.fieldsConfig as FieldConfig[],
            },
            recipient: {
              recipientName,
              recipientEmail,
              courseName,
              ...record,
            } as RecipientData,
            certificateId: certId,
            verificationUrl,
            organizationName: batch.organization.name,
          });

          // Save PDF to storage
          const pdfUrl = await savePDFToStorage(
            pdfBuffer,
            batch.organization.slug,
            certId
          );

          // Create certificate record
          const certificate = await prisma.certificate.create({
            data: {
              batchId: batch.id,
              organizationId: batch.organizationId,
              templateId: batch.templateId,
              recipientName,
              recipientEmail,
              courseNameOrEvent: courseName,
              certificateId: certId,
              pdfUrl,
              verificationUrlSlug: certId,
              metadata: record,
            },
          });

          results.success++;
          results.certificates.push({
            id: certificate.id,
            certificateId: certificate.certificateId,
            recipientName: certificate.recipientName,
          });
        } catch (error) {
          results.failed++;
          results.errors.push({
            recipient: record[columnMapping.recipientEmail || 'recipientEmail'] || 'Unknown',
            error: error instanceof Error ? error.message : 'Unknown error',
          });
        }
      }

      // Update batch status
      const finalStatus = results.failed === recipientsData.records.length ? 'failed' : 'completed';
      await prisma.certificateBatch.update({
        where: { id: batchId },
        data: { status: finalStatus },
      });

      res.json({
        message: 'Certificate generation completed',
        results: {
          total: recipientsData.records.length,
          success: results.success,
          failed: results.failed,
          certificates: results.certificates,
          errors: results.errors.slice(0, 10), // Limit error details
        },
      });
    } catch (error) {
      // Update batch status to failed on unexpected error
      try {
        await prisma.certificateBatch.update({
          where: { id: req.params.batchId },
          data: { status: 'failed' },
        });
      } catch {
        // Ignore
      }
      next(error);
    }
  }
);

/**
 * POST /batches/:batchId/send
 * Send emails for all certificates in a batch
 */
batchGenerationRoutes.post(
  '/send',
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

      // Get batch with certificates
      const batch = await prisma.certificateBatch.findUnique({
        where: { id: batchId },
        include: {
          organization: true,
          certificates: {
            where: { verificationStatus: 'active' },
          },
        },
      });

      if (!batch) {
        res.status(404).json({ error: 'Not Found', message: 'Batch not found' });
        return;
      }

      if (batch.status !== 'completed') {
        res.status(400).json({ 
          error: 'Bad Request', 
          message: 'Batch must be completed before sending emails' 
        });
        return;
      }

      const results = {
        sent: 0,
        failed: 0,
        errors: [] as Array<{ email: string; error: string }>,
      };

      for (const certificate of batch.certificates) {
        try {
          const verificationUrl = `${process.env.APP_URL || 'http://localhost:5173'}/verify/${certificate.certificateId}`;

          await sendCertificateEmail({
            recipientEmail: certificate.recipientEmail,
            recipientName: certificate.recipientName,
            certificateName: certificate.courseNameOrEvent,
            organizationName: batch.organization.name,
            certificateId: certificate.certificateId,
            verificationUrl,
            pdfPath: certificate.pdfUrl 
              ? path.join(__dirname, '../..', certificate.pdfUrl) 
              : undefined,
          }, certificate.id);

          results.sent++;
        } catch (error) {
          results.failed++;
          results.errors.push({
            email: certificate.recipientEmail,
            error: error instanceof Error ? error.message : 'Unknown error',
          });
        }
      }

      res.json({
        message: 'Email sending completed',
        results: {
          total: batch.certificates.length,
          sent: results.sent,
          failed: results.failed,
          errors: results.errors.slice(0, 10),
        },
      });
    } catch (error) {
      next(error);
    }
  }
);
