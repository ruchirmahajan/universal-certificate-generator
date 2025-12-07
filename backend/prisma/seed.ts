/**
 * Database Seed Script
 * Creates sample data for testing and development
 */

import { PrismaClient, BackgroundType, BatchStatus, OrgRole } from '@prisma/client';
import bcrypt from 'bcryptjs';

const prisma = new PrismaClient();

// =============================================================================
// SEED DATA
// =============================================================================

async function main() {
  console.log('🌱 Starting database seed...');

  // Clean existing data (optional - comment out in production)
  console.log('🧹 Cleaning existing data...');
  await prisma.verificationLog.deleteMany();
  await prisma.emailLog.deleteMany();
  await prisma.certificate.deleteMany();
  await prisma.certificateBatch.deleteMany();
  await prisma.template.deleteMany();
  await prisma.webhookSubscription.deleteMany();
  await prisma.invitation.deleteMany();
  await prisma.organizationMembership.deleteMany();
  await prisma.organization.deleteMany();
  await prisma.user.deleteMany();

  // ============================================
  // Create Users
  // ============================================
  console.log('👤 Creating users...');
  
  const passwordHash = await bcrypt.hash('password123', 12);

  const adminUser = await prisma.user.create({
    data: {
      name: 'Admin User',
      email: 'admin@example.com',
      passwordHash,
      role: 'global_admin',
    },
  });

  const orgOwner = await prisma.user.create({
    data: {
      name: 'John Smith',
      email: 'john@example.com',
      passwordHash,
      role: 'user',
    },
  });

  const orgEditor = await prisma.user.create({
    data: {
      name: 'Jane Doe',
      email: 'jane@example.com',
      passwordHash,
      role: 'user',
    },
  });

  console.log(`   Created users: ${adminUser.email}, ${orgOwner.email}, ${orgEditor.email}`);

  // ============================================
  // Create Organizations
  // ============================================
  console.log('🏢 Creating organizations...');

  const techOrg = await prisma.organization.create({
    data: {
      name: 'Tech Academy',
      slug: 'tech-academy',
      logoUrl: null,
      primaryColor: '#3B82F6',
      secondaryColor: '#10B981',
      createdById: orgOwner.id,
    },
  });

  const eduOrg = await prisma.organization.create({
    data: {
      name: 'Education Institute',
      slug: 'edu-institute',
      logoUrl: null,
      primaryColor: '#8B5CF6',
      secondaryColor: '#EC4899',
      createdById: orgOwner.id,
    },
  });

  console.log(`   Created organizations: ${techOrg.name}, ${eduOrg.name}`);

  // ============================================
  // Create Organization Memberships
  // ============================================
  console.log('👥 Creating memberships...');

  await prisma.organizationMembership.createMany({
    data: [
      { userId: orgOwner.id, organizationId: techOrg.id, orgRole: 'owner' },
      { userId: orgEditor.id, organizationId: techOrg.id, orgRole: 'editor' },
      { userId: orgOwner.id, organizationId: eduOrg.id, orgRole: 'owner' },
      { userId: adminUser.id, organizationId: techOrg.id, orgRole: 'admin' },
    ],
  });

  console.log('   Memberships created');

  // ============================================
  // Create Templates
  // ============================================
  console.log('📝 Creating templates...');

  const webDevTemplate = await prisma.template.create({
    data: {
      organizationId: techOrg.id,
      name: 'Web Development Certificate',
      description: 'Certificate template for web development courses',
      backgroundType: 'color',
      backgroundColor: '#FFFBEB',
      fieldsConfig: [
        {
          id: 'title',
          type: 'text',
          label: 'Certificate Title',
          value: 'Certificate of Completion',
          x: 50,
          y: 12,
          fontSize: 36,
          fontWeight: 'bold',
          fontFamily: 'serif',
          color: '#1E40AF',
          align: 'center',
          width: 100,
        },
        {
          id: 'subtitle',
          type: 'text',
          label: 'Subtitle',
          value: 'This is to certify that',
          x: 50,
          y: 28,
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
          y: 38,
          fontSize: 32,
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
          value: 'has successfully completed the course',
          x: 50,
          y: 50,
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
          label: 'Course Name',
          value: '{{courseName}}',
          x: 50,
          y: 58,
          fontSize: 24,
          fontWeight: 'bold',
          fontFamily: 'serif',
          color: '#1E40AF',
          align: 'center',
          width: 100,
        },
        {
          id: 'date',
          type: 'text',
          label: 'Issue Date',
          value: 'Issued on {{issueDate}}',
          x: 50,
          y: 72,
          fontSize: 14,
          fontWeight: 'normal',
          fontFamily: 'serif',
          color: '#6B7280',
          align: 'center',
          width: 100,
        },
        {
          id: 'orgName',
          type: 'text',
          label: 'Organization',
          value: '{{organizationName}}',
          x: 50,
          y: 82,
          fontSize: 18,
          fontWeight: 'bold',
          fontFamily: 'sans-serif',
          color: '#1F2937',
          align: 'center',
          width: 100,
        },
        {
          id: 'qrCode',
          type: 'qr',
          label: 'QR Code',
          x: 88,
          y: 82,
          size: 12,
        },
      ],
      sampleData: {
        recipientName: 'John Doe',
        courseName: 'Full Stack Web Development',
        issueDate: 'December 7, 2025',
        organizationName: 'Tech Academy',
      },
    },
  });

  const dataScTemplate = await prisma.template.create({
    data: {
      organizationId: techOrg.id,
      name: 'Data Science Certificate',
      description: 'Certificate template for data science courses',
      backgroundType: 'color',
      backgroundColor: '#F0FDF4',
      fieldsConfig: [
        {
          id: 'title',
          type: 'text',
          label: 'Certificate Title',
          value: 'Certificate of Achievement',
          x: 50,
          y: 15,
          fontSize: 36,
          fontWeight: 'bold',
          fontFamily: 'serif',
          color: '#065F46',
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
          id: 'courseName',
          type: 'text',
          label: 'Course Name',
          value: '{{courseName}}',
          x: 50,
          y: 55,
          fontSize: 22,
          fontWeight: 'bold',
          fontFamily: 'serif',
          color: '#065F46',
          align: 'center',
          width: 100,
        },
        {
          id: 'date',
          type: 'text',
          label: 'Issue Date',
          value: '{{issueDate}}',
          x: 50,
          y: 70,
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
      ],
      sampleData: {
        recipientName: 'Jane Smith',
        courseName: 'Machine Learning Fundamentals',
        issueDate: 'December 7, 2025',
      },
    },
  });

  console.log(`   Created templates: ${webDevTemplate.name}, ${dataScTemplate.name}`);

  // ============================================
  // Create Batches
  // ============================================
  console.log('📦 Creating batches...');

  const batch1 = await prisma.certificateBatch.create({
    data: {
      organizationId: techOrg.id,
      templateId: webDevTemplate.id,
      name: 'Web Dev Cohort December 2025',
      description: 'Certificates for December 2025 web development bootcamp graduates',
      status: 'completed',
      recipientsData: {
        columns: ['recipientName', 'recipientEmail', 'courseName'],
        records: [
          { recipientName: 'Alice Johnson', recipientEmail: 'alice@example.com', courseName: 'Full Stack Web Development' },
          { recipientName: 'Bob Williams', recipientEmail: 'bob@example.com', courseName: 'Full Stack Web Development' },
          { recipientName: 'Carol Brown', recipientEmail: 'carol@example.com', courseName: 'Full Stack Web Development' },
        ],
        columnMapping: {
          recipientName: 'recipientName',
          recipientEmail: 'recipientEmail',
          courseName: 'courseName',
        },
      },
    },
  });

  const batch2 = await prisma.certificateBatch.create({
    data: {
      organizationId: techOrg.id,
      templateId: dataScTemplate.id,
      name: 'Data Science Workshop Q4',
      description: 'Certificates for Q4 data science workshop participants',
      status: 'draft',
      recipientsData: null,
    },
  });

  console.log(`   Created batches: ${batch1.name}, ${batch2.name}`);

  // ============================================
  // Create Sample Certificates
  // ============================================
  console.log('🎓 Creating sample certificates...');

  const certificates = await Promise.all([
    prisma.certificate.create({
      data: {
        batchId: batch1.id,
        organizationId: techOrg.id,
        templateId: webDevTemplate.id,
        recipientName: 'Alice Johnson',
        recipientEmail: 'alice@example.com',
        courseNameOrEvent: 'Full Stack Web Development',
        certificateId: 'CERT-TEC202512-A1B2C3',
        verificationStatus: 'active',
        verificationUrlSlug: 'CERT-TEC202512-A1B2C3',
        pdfUrl: null, // Would be generated in production
      },
    }),
    prisma.certificate.create({
      data: {
        batchId: batch1.id,
        organizationId: techOrg.id,
        templateId: webDevTemplate.id,
        recipientName: 'Bob Williams',
        recipientEmail: 'bob@example.com',
        courseNameOrEvent: 'Full Stack Web Development',
        certificateId: 'CERT-TEC202512-D4E5F6',
        verificationStatus: 'active',
        verificationUrlSlug: 'CERT-TEC202512-D4E5F6',
        pdfUrl: null,
      },
    }),
    prisma.certificate.create({
      data: {
        batchId: batch1.id,
        organizationId: techOrg.id,
        templateId: webDevTemplate.id,
        recipientName: 'Carol Brown',
        recipientEmail: 'carol@example.com',
        courseNameOrEvent: 'Full Stack Web Development',
        certificateId: 'CERT-TEC202512-G7H8I9',
        verificationStatus: 'active',
        verificationUrlSlug: 'CERT-TEC202512-G7H8I9',
        pdfUrl: null,
      },
    }),
  ]);

  console.log(`   Created ${certificates.length} certificates`);

  // ============================================
  // Create Verification Logs
  // ============================================
  console.log('✅ Creating verification logs...');

  await prisma.verificationLog.createMany({
    data: [
      {
        certificateId: certificates[0].id,
        ipAddress: '192.168.1.1',
        userAgent: 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) Chrome/120.0.0.0',
      },
      {
        certificateId: certificates[0].id,
        ipAddress: '10.0.0.1',
        userAgent: 'Mozilla/5.0 (iPhone; CPU iPhone OS 17_0) Safari/605.1.15',
      },
      {
        certificateId: certificates[1].id,
        ipAddress: '172.16.0.1',
        userAgent: 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) Safari/605.1.15',
      },
    ],
  });

  console.log('   Verification logs created');

  // ============================================
  // Summary
  // ============================================
  console.log('\n✨ Seed completed successfully!');
  console.log('\n📊 Summary:');
  console.log(`   Users: 3`);
  console.log(`   Organizations: 2`);
  console.log(`   Templates: 2`);
  console.log(`   Batches: 2`);
  console.log(`   Certificates: ${certificates.length}`);
  
  console.log('\n🔑 Test Credentials:');
  console.log('   Email: admin@example.com | Password: password123 (Global Admin)');
  console.log('   Email: john@example.com  | Password: password123 (Org Owner)');
  console.log('   Email: jane@example.com  | Password: password123 (Org Editor)');
}

main()
  .catch((e) => {
    console.error('❌ Seed failed:', e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
