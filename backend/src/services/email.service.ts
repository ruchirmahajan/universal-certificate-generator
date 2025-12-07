/**
 * Email Service
 * Handles sending emails via SMTP or SendGrid
 */

import nodemailer from 'nodemailer';
import { EmailLog } from '@prisma/client';
import prisma from '../lib/prisma';

// =============================================================================
// TYPES
// =============================================================================

interface EmailOptions {
  to: string;
  subject: string;
  html: string;
  attachments?: Array<{
    filename: string;
    path?: string;
    content?: Buffer;
  }>;
}

interface SendCertificateEmailOptions {
  recipientEmail: string;
  recipientName: string;
  certificateName: string;
  organizationName: string;
  certificateId: string;
  verificationUrl: string;
  pdfPath?: string;
  pdfBuffer?: Buffer;
}

// =============================================================================
// EMAIL TRANSPORTER
// =============================================================================

/**
 * Create email transporter based on environment config
 */
function createTransporter() {
  const provider = process.env.EMAIL_PROVIDER || 'smtp';

  if (provider === 'sendgrid') {
    // SendGrid configuration
    return nodemailer.createTransport({
      host: 'smtp.sendgrid.net',
      port: 587,
      auth: {
        user: 'apikey',
        pass: process.env.SENDGRID_API_KEY,
      },
    });
  }

  // Default SMTP configuration
  return nodemailer.createTransport({
    host: process.env.SMTP_HOST || 'smtp.gmail.com',
    port: parseInt(process.env.SMTP_PORT || '587'),
    secure: process.env.SMTP_SECURE === 'true',
    auth: {
      user: process.env.SMTP_USER,
      pass: process.env.SMTP_PASS,
    },
  });
}

// =============================================================================
// EMAIL TEMPLATES
// =============================================================================

/**
 * Generate certificate email HTML
 */
function generateCertificateEmailHTML(options: SendCertificateEmailOptions): string {
  const { recipientName, certificateName, organizationName, verificationUrl } = options;

  return `
    <!DOCTYPE html>
    <html>
    <head>
      <meta charset="utf-8">
      <meta name="viewport" content="width=device-width, initial-scale=1.0">
      <title>Your Certificate is Ready!</title>
    </head>
    <body style="margin: 0; padding: 0; font-family: Arial, sans-serif; background-color: #f4f4f4;">
      <table role="presentation" style="width: 100%; border-collapse: collapse;">
        <tr>
          <td align="center" style="padding: 40px 0;">
            <table role="presentation" style="width: 600px; border-collapse: collapse; background-color: #ffffff; border-radius: 8px; box-shadow: 0 2px 8px rgba(0,0,0,0.1);">
              <!-- Header -->
              <tr>
                <td style="padding: 40px 40px 20px; text-align: center; background-color: #3B82F6; border-radius: 8px 8px 0 0;">
                  <h1 style="margin: 0; color: #ffffff; font-size: 24px;">🎉 Congratulations!</h1>
                </td>
              </tr>
              
              <!-- Body -->
              <tr>
                <td style="padding: 40px;">
                  <p style="margin: 0 0 20px; font-size: 16px; color: #333333;">
                    Dear <strong>${recipientName}</strong>,
                  </p>
                  
                  <p style="margin: 0 0 20px; font-size: 16px; color: #333333;">
                    We are pleased to inform you that your certificate for <strong>${certificateName}</strong> 
                    from <strong>${organizationName}</strong> is now ready!
                  </p>
                  
                  <p style="margin: 0 0 30px; font-size: 16px; color: #333333;">
                    Your certificate has been attached to this email. You can also verify it online using the link below.
                  </p>
                  
                  <!-- CTA Button -->
                  <table role="presentation" style="width: 100%; border-collapse: collapse;">
                    <tr>
                      <td align="center">
                        <a href="${verificationUrl}" 
                           style="display: inline-block; padding: 14px 32px; background-color: #3B82F6; color: #ffffff; text-decoration: none; font-size: 16px; font-weight: bold; border-radius: 6px;">
                          Verify Certificate
                        </a>
                      </td>
                    </tr>
                  </table>
                  
                  <p style="margin: 30px 0 0; font-size: 14px; color: #666666;">
                    Verification URL: <a href="${verificationUrl}" style="color: #3B82F6;">${verificationUrl}</a>
                  </p>
                </td>
              </tr>
              
              <!-- Footer -->
              <tr>
                <td style="padding: 20px 40px; text-align: center; background-color: #f8f9fa; border-radius: 0 0 8px 8px; border-top: 1px solid #e9ecef;">
                  <p style="margin: 0; font-size: 12px; color: #666666;">
                    This certificate was issued by ${organizationName}.<br>
                    Certificate ID: ${options.certificateId}
                  </p>
                </td>
              </tr>
            </table>
          </td>
        </tr>
      </table>
    </body>
    </html>
  `;
}

// =============================================================================
// EMAIL SENDING FUNCTIONS
// =============================================================================

/**
 * Send a generic email
 */
export async function sendEmail(options: EmailOptions): Promise<{ messageId: string }> {
  const transporter = createTransporter();

  const mailOptions = {
    from: `"${process.env.EMAIL_FROM_NAME || 'Certificate Generator'}" <${process.env.EMAIL_FROM_ADDRESS || 'noreply@example.com'}>`,
    to: options.to,
    subject: options.subject,
    html: options.html,
    attachments: options.attachments,
  };

  const result = await transporter.sendMail(mailOptions);
  return { messageId: result.messageId };
}

/**
 * Send certificate email with PDF attachment
 */
export async function sendCertificateEmail(
  options: SendCertificateEmailOptions,
  certificateDbId: string
): Promise<EmailLog> {
  // Create email log entry
  const emailLog = await prisma.emailLog.create({
    data: {
      certificateId: certificateDbId,
      status: 'sending',
    },
  });

  try {
    const html = generateCertificateEmailHTML(options);

    const attachments: Array<{ filename: string; path?: string; content?: Buffer }> = [];

    // Add PDF attachment if available
    if (options.pdfPath) {
      attachments.push({
        filename: `certificate-${options.certificateId}.pdf`,
        path: options.pdfPath,
      });
    } else if (options.pdfBuffer) {
      attachments.push({
        filename: `certificate-${options.certificateId}.pdf`,
        content: options.pdfBuffer,
      });
    }

    const result = await sendEmail({
      to: options.recipientEmail,
      subject: `Your Certificate: ${options.certificateName} - ${options.organizationName}`,
      html,
      attachments,
    });

    // Update email log with success
    const updatedLog = await prisma.emailLog.update({
      where: { id: emailLog.id },
      data: {
        status: 'sent',
        providerMessageId: result.messageId,
      },
    });

    return updatedLog;
  } catch (error) {
    // Update email log with failure
    const updatedLog = await prisma.emailLog.update({
      where: { id: emailLog.id },
      data: {
        status: 'failed',
        errorMessage: error instanceof Error ? error.message : 'Unknown error',
      },
    });

    throw error;
  }
}

/**
 * Send invitation email
 */
export async function sendInvitationEmail(
  email: string,
  organizationName: string,
  inviterName: string,
  inviteUrl: string
): Promise<{ messageId: string }> {
  const html = `
    <!DOCTYPE html>
    <html>
    <head>
      <meta charset="utf-8">
      <title>You're Invited!</title>
    </head>
    <body style="margin: 0; padding: 0; font-family: Arial, sans-serif; background-color: #f4f4f4;">
      <table role="presentation" style="width: 100%; border-collapse: collapse;">
        <tr>
          <td align="center" style="padding: 40px 0;">
            <table role="presentation" style="width: 600px; border-collapse: collapse; background-color: #ffffff; border-radius: 8px; box-shadow: 0 2px 8px rgba(0,0,0,0.1);">
              <tr>
                <td style="padding: 40px 40px 20px; text-align: center; background-color: #10B981; border-radius: 8px 8px 0 0;">
                  <h1 style="margin: 0; color: #ffffff; font-size: 24px;">You're Invited!</h1>
                </td>
              </tr>
              <tr>
                <td style="padding: 40px;">
                  <p style="margin: 0 0 20px; font-size: 16px; color: #333333;">
                    <strong>${inviterName}</strong> has invited you to join 
                    <strong>${organizationName}</strong> on Certificate Generator.
                  </p>
                  <table role="presentation" style="width: 100%; border-collapse: collapse;">
                    <tr>
                      <td align="center">
                        <a href="${inviteUrl}" 
                           style="display: inline-block; padding: 14px 32px; background-color: #10B981; color: #ffffff; text-decoration: none; font-size: 16px; font-weight: bold; border-radius: 6px;">
                          Accept Invitation
                        </a>
                      </td>
                    </tr>
                  </table>
                  <p style="margin: 30px 0 0; font-size: 14px; color: #666666;">
                    This invitation expires in 7 days.
                  </p>
                </td>
              </tr>
            </table>
          </td>
        </tr>
      </table>
    </body>
    </html>
  `;

  return sendEmail({
    to: email,
    subject: `${inviterName} invited you to join ${organizationName}`,
    html,
  });
}
