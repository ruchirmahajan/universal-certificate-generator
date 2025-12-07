/**
 * Analytics Routes
 * Handles dashboard analytics and statistics
 */

import { Router, Response, NextFunction } from 'express';
import prisma from '../lib/prisma';
import { authenticate, requireOrgAccess, AuthRequest } from '../middleware/auth.middleware';

const router = Router({ mergeParams: true });

// =============================================================================
// HELPER FUNCTIONS
// =============================================================================

/**
 * Get date N months ago
 */
function getDateMonthsAgo(months: number): Date {
  const date = new Date();
  date.setMonth(date.getMonth() - months);
  date.setHours(0, 0, 0, 0);
  return date;
}

/**
 * Get start of current month
 */
function getStartOfMonth(): Date {
  const date = new Date();
  date.setDate(1);
  date.setHours(0, 0, 0, 0);
  return date;
}

/**
 * Get start of last 30 days
 */
function getLast30Days(): Date {
  const date = new Date();
  date.setDate(date.getDate() - 30);
  date.setHours(0, 0, 0, 0);
  return date;
}

// =============================================================================
// ROUTES
// =============================================================================

/**
 * GET /organizations/:orgId/analytics/overview
 * Get dashboard analytics overview
 */
router.get(
  '/overview',
  authenticate,
  requireOrgAccess(),
  async (req: AuthRequest, res: Response, next: NextFunction): Promise<void> => {
    try {
      const { orgId } = req.params;
      const thirtyDaysAgo = getLast30Days();
      const twelveMonthsAgo = getDateMonthsAgo(12);

      // Get total certificates
      const totalCertificates = await prisma.certificate.count({
        where: { organizationId: orgId },
      });

      // Get certificates issued in last 30 days
      const certificatesLast30Days = await prisma.certificate.count({
        where: {
          organizationId: orgId,
          createdAt: { gte: thirtyDaysAgo },
        },
      });

      // Get total verifications
      const totalVerifications = await prisma.verificationLog.count({
        where: {
          certificate: { organizationId: orgId },
        },
      });

      // Get verifications in last 30 days
      const verificationsLast30Days = await prisma.verificationLog.count({
        where: {
          certificate: { organizationId: orgId },
          verifiedAt: { gte: thirtyDaysAgo },
        },
      });

      // Get certificates by month (last 12 months)
      const certificatesByMonth = await prisma.$queryRaw`
        SELECT 
          DATE_TRUNC('month', "createdAt") as month,
          COUNT(*)::int as count
        FROM certificates
        WHERE "organizationId" = ${orgId}
          AND "createdAt" >= ${twelveMonthsAgo}
        GROUP BY DATE_TRUNC('month', "createdAt")
        ORDER BY month ASC
      ` as Array<{ month: Date; count: number }>;

      // Get verifications by month (last 12 months)
      const verificationsByMonth = await prisma.$queryRaw`
        SELECT 
          DATE_TRUNC('month', vl."verifiedAt") as month,
          COUNT(*)::int as count
        FROM verification_logs vl
        JOIN certificates c ON vl."certificateId" = c.id
        WHERE c."organizationId" = ${orgId}
          AND vl."verifiedAt" >= ${twelveMonthsAgo}
        GROUP BY DATE_TRUNC('month', vl."verifiedAt")
        ORDER BY month ASC
      ` as Array<{ month: Date; count: number }>;

      // Get top templates by usage
      const topTemplates = await prisma.template.findMany({
        where: {
          organizationId: orgId,
          isDeleted: false,
        },
        include: {
          _count: {
            select: { certificates: true },
          },
        },
        orderBy: {
          certificates: { _count: 'desc' },
        },
        take: 5,
      });

      // Get recent certificates
      const recentCertificates = await prisma.certificate.findMany({
        where: { organizationId: orgId },
        include: {
          template: {
            select: { name: true },
          },
        },
        orderBy: { createdAt: 'desc' },
        take: 10,
      });

      // Get batch status summary
      const batchStats = await prisma.certificateBatch.groupBy({
        by: ['status'],
        where: { organizationId: orgId },
        _count: true,
      });

      // Format monthly data for charts
      const formatMonthlyData = (data: Array<{ month: Date; count: number }>) => {
        const months = [];
        const now = new Date();
        for (let i = 11; i >= 0; i--) {
          const date = new Date(now.getFullYear(), now.getMonth() - i, 1);
          const monthStr = date.toISOString().substring(0, 7);
          const found = data.find(
            (d) => d.month.toISOString().substring(0, 7) === monthStr
          );
          months.push({
            month: monthStr,
            label: date.toLocaleDateString('en-US', { month: 'short', year: '2-digit' }),
            count: found?.count || 0,
          });
        }
        return months;
      };

      res.json({
        overview: {
          totalCertificates,
          certificatesLast30Days,
          totalVerifications,
          verificationsLast30Days,
        },
        charts: {
          certificatesByMonth: formatMonthlyData(certificatesByMonth),
          verificationsByMonth: formatMonthlyData(verificationsByMonth),
        },
        topTemplates: topTemplates.map((t) => ({
          id: t.id,
          name: t.name,
          certificateCount: t._count.certificates,
        })),
        recentCertificates: recentCertificates.map((c) => ({
          id: c.id,
          certificateId: c.certificateId,
          recipientName: c.recipientName,
          templateName: c.template.name,
          createdAt: c.createdAt,
        })),
        batchStats: batchStats.reduce((acc, curr) => {
          acc[curr.status] = curr._count;
          return acc;
        }, {} as Record<string, number>),
      });
    } catch (error) {
      next(error);
    }
  }
);

/**
 * GET /organizations/:orgId/analytics/templates/:templateId
 * Get analytics for a specific template
 */
router.get(
  '/templates/:templateId',
  authenticate,
  requireOrgAccess(),
  async (req: AuthRequest, res: Response, next: NextFunction): Promise<void> => {
    try {
      const { orgId, templateId } = req.params;
      const thirtyDaysAgo = getLast30Days();

      // Verify template belongs to org
      const template = await prisma.template.findFirst({
        where: {
          id: templateId,
          organizationId: orgId,
        },
      });

      if (!template) {
        res.status(404).json({ error: 'Not Found', message: 'Template not found' });
        return;
      }

      // Get certificate stats for this template
      const totalCertificates = await prisma.certificate.count({
        where: { templateId },
      });

      const certificatesLast30Days = await prisma.certificate.count({
        where: {
          templateId,
          createdAt: { gte: thirtyDaysAgo },
        },
      });

      // Get verification stats
      const totalVerifications = await prisma.verificationLog.count({
        where: {
          certificate: { templateId },
        },
      });

      // Get status breakdown
      const statusBreakdown = await prisma.certificate.groupBy({
        by: ['verificationStatus'],
        where: { templateId },
        _count: true,
      });

      // Get batches using this template
      const batches = await prisma.certificateBatch.findMany({
        where: { templateId },
        include: {
          _count: {
            select: { certificates: true },
          },
        },
        orderBy: { createdAt: 'desc' },
        take: 10,
      });

      res.json({
        template: {
          id: template.id,
          name: template.name,
        },
        stats: {
          totalCertificates,
          certificatesLast30Days,
          totalVerifications,
          statusBreakdown: statusBreakdown.reduce((acc, curr) => {
            acc[curr.verificationStatus] = curr._count;
            return acc;
          }, {} as Record<string, number>),
        },
        recentBatches: batches.map((b) => ({
          id: b.id,
          name: b.name,
          status: b.status,
          certificateCount: b._count.certificates,
          createdAt: b.createdAt,
        })),
      });
    } catch (error) {
      next(error);
    }
  }
);

export default router;
