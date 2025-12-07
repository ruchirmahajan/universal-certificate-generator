/**
 * Entry point for the Certificate Generator Backend API
 * Sets up Express server with middleware and routes
 */

import express, { Express, Request, Response, NextFunction } from 'express';
import cors from 'cors';
import dotenv from 'dotenv';
import path from 'path';

// Load environment variables
dotenv.config();

// Import routes
import authRoutes from './routes/auth.routes';
import organizationRoutes from './routes/organization.routes';
import templateRoutes, { orgTemplateRoutes } from './routes/template.routes';
import batchRoutes, { orgBatchRoutes } from './routes/batch.routes';
import certificateRoutes, { orgCertificateRoutes, batchGenerationRoutes } from './routes/certificate.routes';
import publicRoutes from './routes/public.routes';
import analyticsRoutes from './routes/analytics.routes';
import webhookRoutes from './routes/webhook.routes';

// Initialize Express app
const app: Express = express();
const PORT = process.env.PORT || 3001;

// =============================================================================
// MIDDLEWARE
// =============================================================================

// Enable CORS for frontend
app.use(cors({
  origin: [
    'http://localhost:5173',
    'http://localhost:5174',
    'http://localhost:5175',
    process.env.APP_URL || 'http://localhost:5173'
  ],
  credentials: true,
}));

// Parse JSON bodies
app.use(express.json({ limit: '10mb' }));

// Parse URL-encoded bodies (for form submissions)
app.use(express.urlencoded({ extended: true, limit: '10mb' }));

// Serve static files from storage folder (for PDF downloads)
app.use('/storage', express.static(path.join(__dirname, '../storage')));

// Request logging middleware (development only)
if (process.env.NODE_ENV === 'development') {
  app.use((req: Request, _res: Response, next: NextFunction) => {
    console.log(`${new Date().toISOString()} ${req.method} ${req.path}`);
    next();
  });
}

// =============================================================================
// ROUTES
// =============================================================================

// Health check endpoint
app.get('/health', (_req: Request, res: Response) => {
  res.json({ status: 'ok', timestamp: new Date().toISOString() });
});

// API routes
app.use('/auth', authRoutes);
app.use('/organizations', organizationRoutes);
app.use('/organizations/:orgId/templates', orgTemplateRoutes);
app.use('/organizations/:orgId/batches', orgBatchRoutes);
app.use('/organizations/:orgId/certificates', orgCertificateRoutes);
app.use('/organizations/:orgId/analytics', analyticsRoutes);
app.use('/organizations/:orgId/webhooks', webhookRoutes);
app.use('/templates', templateRoutes);
app.use('/batches', batchRoutes);
app.use('/batches/:batchId', batchGenerationRoutes);
app.use('/certificates', certificateRoutes);
app.use('/public', publicRoutes);

// =============================================================================
// ERROR HANDLING
// =============================================================================

// 404 handler
app.use((_req: Request, res: Response) => {
  res.status(404).json({ error: 'Not Found', message: 'The requested resource was not found' });
});

// Global error handler
app.use((err: Error, _req: Request, res: Response, _next: NextFunction) => {
  console.error('Error:', err.message);
  console.error(err.stack);

  // Don't leak error details in production
  const message = process.env.NODE_ENV === 'production' 
    ? 'Internal Server Error' 
    : err.message;

  res.status(500).json({ 
    error: 'Internal Server Error', 
    message 
  });
});

// =============================================================================
// START SERVER
// =============================================================================

app.listen(PORT, () => {
  console.log(`🚀 Server running on http://localhost:${PORT}`);
  console.log(`📚 Environment: ${process.env.NODE_ENV || 'development'}`);
});

export default app;
