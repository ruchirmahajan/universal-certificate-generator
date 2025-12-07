/**
 * Webhook Routes
 * Handles webhook subscription management
 */

import { Router, Response, NextFunction } from 'express';
import { body, validationResult } from 'express-validator';
import prisma from '../lib/prisma';
import { authenticate, requireOrgAccess, AuthRequest, canAdmin } from '../middleware/auth.middleware';
import { v4 as uuidv4 } from 'uuid';

const router = Router({ mergeParams: true });

// =============================================================================
// VALIDATION
// =============================================================================

const webhookValidation = [
  body('targetUrl').isURL().withMessage('Valid URL is required'),
  body('eventType').isIn([
    'certificate_issued',
    'certificate_revoked',
    'batch_completed',
    'verification_logged',
  ]).withMessage('Invalid event type'),
];

// =============================================================================
// WEBHOOK EVENT TYPES
// =============================================================================

export const WEBHOOK_EVENTS = {
  CERTIFICATE_ISSUED: 'certificate_issued',
  CERTIFICATE_REVOKED: 'certificate_revoked',
  BATCH_COMPLETED: 'batch_completed',
  VERIFICATION_LOGGED: 'verification_logged',
} as const;

// =============================================================================
// ROUTES
// =============================================================================

/**
 * GET /organizations/:orgId/webhooks
 * List webhooks for an organization
 */
router.get(
  '/:orgId',
  authenticate,
  requireOrgAccess(['owner', 'admin']),
  async (req: AuthRequest, res: Response, next: NextFunction): Promise<void> => {
    try {
      const { orgId } = req.params;

      const webhooks = await prisma.webhookSubscription.findMany({
        where: { organizationId: orgId },
        select: {
          id: true,
          targetUrl: true,
          eventType: true,
          isActive: true,
          createdAt: true,
          // Don't expose secret in list view
        },
        orderBy: { createdAt: 'desc' },
      });

      res.json({ webhooks });
    } catch (error) {
      next(error);
    }
  }
);

/**
 * POST /organizations/:orgId/webhooks
 * Create a webhook subscription
 */
router.post(
  '/:orgId',
  authenticate,
  requireOrgAccess(['owner', 'admin']),
  webhookValidation,
  async (req: AuthRequest, res: Response, next: NextFunction): Promise<void> => {
    try {
      // Check validation errors
      const errors = validationResult(req);
      if (!errors.isEmpty()) {
        res.status(400).json({ error: 'Validation Error', details: errors.array() });
        return;
      }

      const { orgId } = req.params;
      const { targetUrl, eventType } = req.body;

      // Check for duplicate webhook
      const existing = await prisma.webhookSubscription.findFirst({
        where: {
          organizationId: orgId,
          targetUrl,
          eventType,
        },
      });

      if (existing) {
        res.status(409).json({ 
          error: 'Conflict', 
          message: 'Webhook with this URL and event type already exists' 
        });
        return;
      }

      // Generate secret for webhook verification
      const secret = uuidv4();

      const webhook = await prisma.webhookSubscription.create({
        data: {
          organizationId: orgId,
          targetUrl,
          eventType,
          secret,
        },
      });

      // Return secret only on creation (user should store it)
      res.status(201).json({
        message: 'Webhook created successfully',
        webhook: {
          id: webhook.id,
          targetUrl: webhook.targetUrl,
          eventType: webhook.eventType,
          secret: webhook.secret, // Only exposed on creation
          isActive: webhook.isActive,
          createdAt: webhook.createdAt,
        },
      });
    } catch (error) {
      next(error);
    }
  }
);

/**
 * PUT /webhooks/:webhookId
 * Update webhook (toggle active status)
 */
router.put(
  '/:webhookId',
  authenticate,
  async (req: AuthRequest, res: Response, next: NextFunction): Promise<void> => {
    try {
      const { webhookId } = req.params;
      const { isActive } = req.body;
      const userId = req.user!.id;

      // Get webhook with org info
      const webhook = await prisma.webhookSubscription.findUnique({
        where: { id: webhookId },
      });

      if (!webhook) {
        res.status(404).json({ error: 'Not Found', message: 'Webhook not found' });
        return;
      }

      // Check user has admin access to the org
      const membership = await prisma.organizationMembership.findUnique({
        where: {
          userId_organizationId: {
            userId,
            organizationId: webhook.organizationId,
          },
        },
      });

      if (!membership || !canAdmin(membership.orgRole)) {
        res.status(403).json({ error: 'Forbidden', message: 'Insufficient permissions' });
        return;
      }

      const updatedWebhook = await prisma.webhookSubscription.update({
        where: { id: webhookId },
        data: { isActive },
        select: {
          id: true,
          targetUrl: true,
          eventType: true,
          isActive: true,
          createdAt: true,
        },
      });

      res.json({
        message: 'Webhook updated successfully',
        webhook: updatedWebhook,
      });
    } catch (error) {
      next(error);
    }
  }
);

/**
 * DELETE /webhooks/:webhookId
 * Delete a webhook subscription
 */
router.delete(
  '/:webhookId',
  authenticate,
  async (req: AuthRequest, res: Response, next: NextFunction): Promise<void> => {
    try {
      const { webhookId } = req.params;
      const userId = req.user!.id;

      // Get webhook with org info
      const webhook = await prisma.webhookSubscription.findUnique({
        where: { id: webhookId },
      });

      if (!webhook) {
        res.status(404).json({ error: 'Not Found', message: 'Webhook not found' });
        return;
      }

      // Check user has admin access to the org
      const membership = await prisma.organizationMembership.findUnique({
        where: {
          userId_organizationId: {
            userId,
            organizationId: webhook.organizationId,
          },
        },
      });

      if (!membership || !canAdmin(membership.orgRole)) {
        res.status(403).json({ error: 'Forbidden', message: 'Insufficient permissions' });
        return;
      }

      await prisma.webhookSubscription.delete({
        where: { id: webhookId },
      });

      res.json({ message: 'Webhook deleted successfully' });
    } catch (error) {
      next(error);
    }
  }
);

export default router;

// =============================================================================
// WEBHOOK TRIGGER HELPER
// =============================================================================

/**
 * Trigger webhooks for an event
 * This function is called from other services when events occur
 */
export async function triggerWebhooks(
  organizationId: string,
  eventType: string,
  payload: Record<string, unknown>
): Promise<void> {
  try {
    // Get active webhooks for this org and event
    const webhooks = await prisma.webhookSubscription.findMany({
      where: {
        organizationId,
        eventType,
        isActive: true,
      },
    });

    // Send webhook requests in parallel (fire and forget)
    const promises = webhooks.map(async (webhook) => {
      try {
        const response = await fetch(webhook.targetUrl, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'X-Webhook-Secret': webhook.secret,
            'X-Event-Type': eventType,
          },
          body: JSON.stringify({
            event: eventType,
            timestamp: new Date().toISOString(),
            organizationId,
            data: payload,
          }),
        });

        if (!response.ok) {
          console.error(`Webhook failed: ${webhook.targetUrl} - ${response.status}`);
        }
      } catch (error) {
        console.error(`Webhook error: ${webhook.targetUrl}`, error);
      }
    });

    // Don't wait for webhooks to complete
    Promise.all(promises).catch(console.error);
  } catch (error) {
    console.error('Error triggering webhooks:', error);
  }
}
