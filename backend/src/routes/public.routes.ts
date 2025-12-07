/**
 * Public Routes
 * Handles public certificate verification
 */

import { Router, Request, Response, NextFunction } from 'express';
import prisma from '../lib/prisma';

const router = Router();

// =============================================================================
// ROUTES
// =============================================================================

/**
 * GET /public/verify/:certificateId
 * Public endpoint for certificate verification
 */
router.get(
  '/verify/:certificateId',
  async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const { certificateId } = req.params;

      // Find certificate by public ID or slug
      const certificate = await prisma.certificate.findFirst({
        where: {
          OR: [
            { certificateId: certificateId },
            { verificationUrlSlug: certificateId },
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
              logoUrl: true,
              primaryColor: true,
            },
          },
        },
      });

      if (!certificate) {
        res.status(404).json({ 
          error: 'Not Found', 
          message: 'Certificate not found',
          valid: false,
        });
        return;
      }

      // Log verification event
      await prisma.verificationLog.create({
        data: {
          certificateId: certificate.id,
          ipAddress: req.ip || req.headers['x-forwarded-for']?.toString() || 'unknown',
          userAgent: req.headers['user-agent'] || 'unknown',
        },
      });

      // Determine validity
      const isValid = certificate.verificationStatus === 'active';

      // Build response
      const response = {
        valid: isValid,
        status: certificate.verificationStatus,
        certificate: {
          id: certificate.certificateId,
          recipientName: certificate.recipientName,
          courseNameOrEvent: certificate.courseNameOrEvent,
          issueDate: certificate.issueDate,
          pdfUrl: certificate.pdfUrl,
          organization: {
            name: certificate.organization.name,
            logoUrl: certificate.organization.logoUrl,
            primaryColor: certificate.organization.primaryColor,
          },
          template: {
            name: certificate.template.name,
          },
        },
      };

      // Add status message
      if (certificate.verificationStatus === 'revoked') {
        Object.assign(response, {
          message: 'This certificate has been revoked.',
        });
      } else if (certificate.verificationStatus === 'expired') {
        Object.assign(response, {
          message: 'This certificate has expired.',
        });
      }

      res.json(response);
    } catch (error) {
      next(error);
    }
  }
);

/**
 * GET /public/certificate/:certificateId/pdf
 * Redirect to PDF download
 */
router.get(
  '/certificate/:certificateId/pdf',
  async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const { certificateId } = req.params;

      const certificate = await prisma.certificate.findFirst({
        where: {
          OR: [
            { certificateId: certificateId },
            { verificationUrlSlug: certificateId },
          ],
        },
        select: {
          pdfUrl: true,
          verificationStatus: true,
        },
      });

      if (!certificate || !certificate.pdfUrl) {
        res.status(404).json({ error: 'Not Found', message: 'Certificate PDF not found' });
        return;
      }

      if (certificate.verificationStatus === 'revoked') {
        res.status(403).json({ error: 'Forbidden', message: 'Certificate has been revoked' });
        return;
      }

      // Redirect to PDF file
      res.redirect(certificate.pdfUrl);
    } catch (error) {
      next(error);
    }
  }
);

export default router;
