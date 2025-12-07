/**
 * PDF Generation Service
 * Creates certificate PDFs using pdf-lib
 */

import { PDFDocument, rgb, StandardFonts, PDFFont, PDFPage } from 'pdf-lib';
import QRCode from 'qrcode';
import fs from 'fs/promises';
import path from 'path';

// =============================================================================
// TYPES
// =============================================================================

export interface FieldConfig {
  id: string;
  type: 'text' | 'qr' | 'image';
  label?: string;
  value?: string;
  x: number;      // Percentage from left (0-100)
  y: number;      // Percentage from top (0-100)
  fontSize?: number;
  fontWeight?: 'normal' | 'bold';
  fontFamily?: 'serif' | 'sans-serif' | 'monospace';
  color?: string;
  align?: 'left' | 'center' | 'right';
  width?: number; // Percentage width
  size?: number;  // For QR code size
}

export interface TemplateConfig {
  backgroundType: 'color' | 'image';
  backgroundColor: string;
  backgroundImageUrl?: string;
  fieldsConfig: FieldConfig[];
}

export interface RecipientData {
  recipientName: string;
  recipientEmail: string;
  courseName: string;
  issueDate?: string;
  [key: string]: string | undefined;
}

export interface GeneratePDFOptions {
  template: TemplateConfig;
  recipient: RecipientData;
  certificateId: string;
  verificationUrl: string;
  organizationName: string;
}

// =============================================================================
// HELPER FUNCTIONS
// =============================================================================

/**
 * Parse hex color to RGB values (0-1 range for pdf-lib)
 */
function hexToRgb(hex: string): { r: number; g: number; b: number } {
  const result = /^#?([a-f\d]{2})([a-f\d]{2})([a-f\d]{2})$/i.exec(hex);
  if (result) {
    return {
      r: parseInt(result[1], 16) / 255,
      g: parseInt(result[2], 16) / 255,
      b: parseInt(result[3], 16) / 255,
    };
  }
  return { r: 0, g: 0, b: 0 };
}

/**
 * Replace template variables with actual values
 * Variables are in format {{variableName}}
 */
function replaceVariables(text: string, data: RecipientData): string {
  return text.replace(/\{\{(\w+)\}\}/g, (match, key) => {
    return data[key] || match;
  });
}

/**
 * Get font based on weight and family
 */
async function getFont(
  pdfDoc: PDFDocument,
  fontFamily: string = 'serif',
  fontWeight: string = 'normal'
): Promise<PDFFont> {
  let fontName: typeof StandardFonts[keyof typeof StandardFonts];

  switch (fontFamily) {
    case 'sans-serif':
      fontName = fontWeight === 'bold' ? StandardFonts.HelveticaBold : StandardFonts.Helvetica;
      break;
    case 'monospace':
      fontName = fontWeight === 'bold' ? StandardFonts.CourierBold : StandardFonts.Courier;
      break;
    case 'serif':
    default:
      fontName = fontWeight === 'bold' ? StandardFonts.TimesRomanBold : StandardFonts.TimesRoman;
      break;
  }

  return await pdfDoc.embedFont(fontName);
}

/**
 * Draw text on PDF page with proper alignment
 */
function drawText(
  page: PDFPage,
  text: string,
  font: PDFFont,
  field: FieldConfig,
  pageWidth: number,
  pageHeight: number
): void {
  const fontSize = field.fontSize || 16;
  const textWidth = font.widthOfTextAtSize(text, fontSize);
  const fieldWidth = (field.width || 100) / 100 * pageWidth;
  
  // Calculate x position based on alignment
  let x: number;
  const baseX = (field.x / 100) * pageWidth;
  
  switch (field.align) {
    case 'right':
      x = baseX + fieldWidth - textWidth;
      break;
    case 'center':
      x = baseX + (fieldWidth - textWidth) / 2 - (fieldWidth / 2);
      break;
    case 'left':
    default:
      x = baseX - (fieldWidth / 2);
      break;
  }

  // Calculate y position (pdf-lib uses bottom-left origin)
  const y = pageHeight - (field.y / 100) * pageHeight - fontSize;

  // Get color
  const color = hexToRgb(field.color || '#000000');

  page.drawText(text, {
    x: Math.max(0, x),
    y: Math.max(0, y),
    size: fontSize,
    font,
    color: rgb(color.r, color.g, color.b),
  });
}

// =============================================================================
// MAIN PDF GENERATION FUNCTION
// =============================================================================

/**
 * Generate a certificate PDF
 */
export async function generateCertificatePDF(options: GeneratePDFOptions): Promise<Buffer> {
  const { template, recipient, certificateId, verificationUrl, organizationName } = options;

  // Create PDF document (A4 landscape)
  const pdfDoc = await PDFDocument.create();
  const pageWidth = 841.89; // A4 landscape width in points
  const pageHeight = 595.28; // A4 landscape height in points
  const page = pdfDoc.addPage([pageWidth, pageHeight]);

  // Draw background
  if (template.backgroundType === 'color' && template.backgroundColor) {
    const bgColor = hexToRgb(template.backgroundColor);
    page.drawRectangle({
      x: 0,
      y: 0,
      width: pageWidth,
      height: pageHeight,
      color: rgb(bgColor.r, bgColor.g, bgColor.b),
    });
  }

  // Add background image if specified
  if (template.backgroundType === 'image' && template.backgroundImageUrl) {
    try {
      // If URL is a data URL or remote URL, fetch it
      let imageBytes: Uint8Array;
      
      if (template.backgroundImageUrl.startsWith('data:')) {
        // Handle data URL
        const base64Data = template.backgroundImageUrl.split(',')[1];
        imageBytes = Uint8Array.from(Buffer.from(base64Data, 'base64'));
      } else if (template.backgroundImageUrl.startsWith('http')) {
        // Fetch remote image
        const response = await fetch(template.backgroundImageUrl);
        const arrayBuffer = await response.arrayBuffer();
        imageBytes = new Uint8Array(arrayBuffer);
      } else {
        // Local file path
        const fileBuffer = await fs.readFile(template.backgroundImageUrl);
        imageBytes = new Uint8Array(fileBuffer);
      }

      // Determine image type and embed
      const isPng = template.backgroundImageUrl.includes('png');
      const image = isPng 
        ? await pdfDoc.embedPng(imageBytes)
        : await pdfDoc.embedJpg(imageBytes);

      page.drawImage(image, {
        x: 0,
        y: 0,
        width: pageWidth,
        height: pageHeight,
      });
    } catch (error) {
      console.error('Failed to embed background image:', error);
      // Continue without background image
    }
  }

  // Add decorative border
  const borderColor = hexToRgb('#D4AF37'); // Gold color
  const borderWidth = 3;
  const margin = 20;

  page.drawRectangle({
    x: margin,
    y: margin,
    width: pageWidth - 2 * margin,
    height: pageHeight - 2 * margin,
    borderColor: rgb(borderColor.r, borderColor.g, borderColor.b),
    borderWidth,
  });

  // Draw inner border
  page.drawRectangle({
    x: margin + 10,
    y: margin + 10,
    width: pageWidth - 2 * (margin + 10),
    height: pageHeight - 2 * (margin + 10),
    borderColor: rgb(borderColor.r, borderColor.g, borderColor.b),
    borderWidth: 1,
  });

  // Prepare recipient data with formatted date
  const recipientData: RecipientData = {
    ...recipient,
    issueDate: recipient.issueDate || new Date().toLocaleDateString('en-US', {
      year: 'numeric',
      month: 'long',
      day: 'numeric',
    }),
    organizationName,
    certificateId,
  };

  // Process each field in the template
  for (const field of template.fieldsConfig) {
    if (field.type === 'text' && field.value) {
      // Replace variables in text
      const text = replaceVariables(field.value, recipientData);
      const font = await getFont(pdfDoc, field.fontFamily, field.fontWeight);
      drawText(page, text, font, field, pageWidth, pageHeight);
    } else if (field.type === 'qr') {
      // Generate and embed QR code
      try {
        const qrDataUrl = await QRCode.toDataURL(verificationUrl, {
          width: 150,
          margin: 1,
          color: {
            dark: '#000000',
            light: '#ffffff',
          },
        });

        const qrBase64 = qrDataUrl.split(',')[1];
        const qrBytes = Uint8Array.from(Buffer.from(qrBase64, 'base64'));
        const qrImage = await pdfDoc.embedPng(qrBytes);

        const qrSize = (field.size || 15) / 100 * Math.min(pageWidth, pageHeight);
        const qrX = (field.x / 100) * pageWidth - qrSize / 2;
        const qrY = pageHeight - (field.y / 100) * pageHeight - qrSize / 2;

        page.drawImage(qrImage, {
          x: qrX,
          y: qrY,
          width: qrSize,
          height: qrSize,
        });
      } catch (error) {
        console.error('Failed to generate QR code:', error);
      }
    }
  }

  // Add certificate ID at the bottom
  const idFont = await pdfDoc.embedFont(StandardFonts.Helvetica);
  const idText = `Certificate ID: ${certificateId}`;
  const idWidth = idFont.widthOfTextAtSize(idText, 10);
  
  page.drawText(idText, {
    x: (pageWidth - idWidth) / 2,
    y: 35,
    size: 10,
    font: idFont,
    color: rgb(0.4, 0.4, 0.4),
  });

  // Serialize PDF to bytes
  const pdfBytes = await pdfDoc.save();
  return Buffer.from(pdfBytes);
}

/**
 * Save PDF to storage folder
 */
export async function savePDFToStorage(
  pdfBuffer: Buffer,
  organizationSlug: string,
  certificateId: string
): Promise<string> {
  // Create storage directory if it doesn't exist
  const storageDir = path.join(__dirname, '../../storage/certificates', organizationSlug);
  await fs.mkdir(storageDir, { recursive: true });

  // Generate filename
  const filename = `${certificateId}.pdf`;
  const filePath = path.join(storageDir, filename);

  // Write file
  await fs.writeFile(filePath, pdfBuffer);

  // Return relative URL for storage
  return `/storage/certificates/${organizationSlug}/${filename}`;
}

/**
 * Generate unique certificate ID
 * Format: CERT-ORGYYYYMM-XXXX
 */
export function generateCertificateId(orgSlug: string): string {
  const now = new Date();
  const year = now.getFullYear();
  const month = String(now.getMonth() + 1).padStart(2, '0');
  const random = Math.random().toString(36).substring(2, 8).toUpperCase();
  
  // Take first 3 chars of org slug (uppercase)
  const orgCode = orgSlug.substring(0, 3).toUpperCase();
  
  return `CERT-${orgCode}${year}${month}-${random}`;
}
