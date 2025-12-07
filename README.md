# Universal Certificate Generator

A multi-tenant web application for organizations to design, generate, and manage digital certificates with email delivery and public verification.

## Features

- 🏢 **Multi-tenant Architecture** - Multiple organizations with role-based access control
- 🎨 **Template Designer** - Visual certificate template builder with customizable fields
- 📊 **Batch Processing** - Bulk certificate generation from CSV uploads
- 📧 **Email Delivery** - Automated certificate delivery to recipients
- ✅ **Public Verification** - QR code and URL-based certificate verification
- 📈 **Analytics Dashboard** - Track certificates, verifications, and trends

## Tech Stack

### Backend
- **Runtime:** Node.js with TypeScript
- **Framework:** Express.js
- **Database:** PostgreSQL with Prisma ORM
- **Authentication:** JWT (Access + Refresh tokens)
- **PDF Generation:** PDFKit
- **Email:** Nodemailer

### Frontend
- **Framework:** React 18 with TypeScript
- **Build Tool:** Vite
- **Styling:** Tailwind CSS
- **Charts:** Recharts
- **HTTP Client:** Axios

## Prerequisites

Before running this project, ensure you have the following installed:

1. **Node.js** (v18 or higher) - [Download](https://nodejs.org/)
2. **Docker Desktop** - [Download](https://www.docker.com/products/docker-desktop/)
3. **Git** - [Download](https://git-scm.com/)

## Project Structure

```
Universal Certification Generator/
├── backend/                 # Express.js API server
│   ├── prisma/             # Database schema and migrations
│   │   ├── schema.prisma   # Prisma schema
│   │   └── seed.ts         # Database seeding
│   ├── src/
│   │   ├── index.ts        # Server entry point
│   │   ├── routes/         # API route handlers
│   │   ├── middleware/     # Auth & error middleware
│   │   ├── services/       # Business logic (PDF, Email)
│   │   └── lib/            # Prisma client
│   └── package.json
├── frontend/               # React SPA
│   ├── src/
│   │   ├── components/     # Reusable UI components
│   │   ├── pages/          # Page components
│   │   ├── context/        # React contexts (Auth, Org)
│   │   ├── services/       # API client
│   │   └── types/          # TypeScript definitions
│   └── package.json
└── README.md
```

---

## 🚀 Step-by-Step Setup Instructions

### Step 1: Open Project in VS Code

Open the project folder in VS Code or navigate to it in your terminal:

```powershell
cd "C:\path\to\Universal Certification Generator"
```

### Step 2: Start PostgreSQL Database with Docker

Make sure **Docker Desktop** is running, then execute:

```powershell
docker run --name certgen_postgres -e POSTGRES_USER=certgen -e POSTGRES_PASSWORD=certgen123 -e POSTGRES_DB=certgen -p 5433:5432 -d postgres:15
```

> **Note:** We use port `5433` to avoid conflicts with any existing PostgreSQL installation on port 5432.

Verify the container is running:

```powershell
docker ps
```

You should see `certgen_postgres` in the list.

### Step 3: Setup Backend

#### 3.1 Navigate to Backend Directory

```powershell
cd backend
```

#### 3.2 Install Dependencies

```powershell
npm install
```

#### 3.3 Create Environment File

Create a file named `.env` in the `backend` folder with the following content:

```env
# Database
DATABASE_URL="postgresql://certgen:certgen123@localhost:5433/certgen?schema=public"

# JWT Secrets (change these in production!)
JWT_ACCESS_SECRET="your-super-secret-access-key-change-in-production"
JWT_REFRESH_SECRET="your-super-secret-refresh-key-change-in-production"
JWT_ACCESS_EXPIRY="15m"
JWT_REFRESH_EXPIRY="7d"

# Server
PORT=3001
NODE_ENV=development

# Frontend URL (for CORS and email links)
APP_URL=http://localhost:5173

# Email Configuration (optional - for sending certificates)
SMTP_HOST=smtp.gmail.com
SMTP_PORT=587
SMTP_USER=your-email@gmail.com
SMTP_PASS=your-app-password
EMAIL_FROM="CertGen <noreply@certgen.com>"
```

#### 3.4 Run Database Migrations

```powershell
npx prisma migrate dev
```

When prompted for a migration name, enter: `init`

#### 3.5 Seed the Database

```powershell
npx prisma db seed
```

This creates test users and sample data.

#### 3.6 Start the Backend Server

```powershell
npm run dev
```

✅ Backend will be running at: **http://localhost:3001**

### Step 4: Setup Frontend

#### 4.1 Open a New Terminal

Keep the backend running and open a **new terminal window**.

#### 4.2 Navigate to Frontend Directory

```powershell
cd frontend
```

#### 4.3 Install Dependencies

```powershell
npm install
```

#### 4.4 Create Environment File

Create a file named `.env` in the `frontend` folder:

```env
VITE_API_URL=http://localhost:3001
```

#### 4.5 Start the Frontend Server

```powershell
npm run dev
```

✅ Frontend will be running at: **http://localhost:5173**

### Step 5: Access the Application

Open your browser and navigate to:

🌐 **http://localhost:5173**

---

## 👤 Test Accounts

The database seed creates the following test accounts:

| Email | Password | Role | Organizations |
|-------|----------|------|---------------|
| `john@example.com` | `password123` | User | Tech Academy (Owner), EduCorp (Editor) |
| `admin@example.com` | `password123` | Global Admin | Globant (Owner) |
| `jane@example.com` | `password123` | User | Tech Academy (Editor) |

---

## 📋 Common Commands Reference

### Backend Commands

```powershell
# Navigate to backend
cd backend

# Start development server
npm run dev

# Run database migrations
npx prisma migrate dev

# Reset database (deletes all data)
npx prisma migrate reset

# Seed database with test data
npx prisma db seed

# Open Prisma Studio (database GUI)
npx prisma studio

# Generate Prisma client after schema changes
npx prisma generate
```

### Frontend Commands

```powershell
# Navigate to frontend
cd frontend

# Start development server
npm run dev

# Build for production
npm run build

# Preview production build
npm run preview

# Lint code
npm run lint
```

### Docker Commands

```powershell
# Start PostgreSQL container (if stopped)
docker start certgen_postgres

# Stop PostgreSQL container
docker stop certgen_postgres

# View container logs
docker logs certgen_postgres

# Check running containers
docker ps

# Remove container (WARNING: deletes all data)
docker rm -f certgen_postgres
```

---

## 🔧 Troubleshooting

### "Site cannot be reached" / Servers not running

1. Kill any existing Node processes:
   ```powershell
   taskkill /F /IM node.exe
   ```

2. Restart both servers:
   ```powershell
   # Terminal 1 - Backend
   cd backend
   npm run dev
   
   # Terminal 2 - Frontend
   cd frontend
   npm run dev
   ```

### "EADDRINUSE: address already in use"

Port is already in use. Find and kill the process:

```powershell
# Find process using port 3001 (backend)
netstat -ano | findstr :3001

# Find process using port 5173 (frontend)
netstat -ano | findstr :5173

# Kill process by PID (replace <PID> with actual number)
taskkill /PID <PID> /F
```

### Database Connection Errors

1. Ensure Docker Desktop is running
2. Check if the PostgreSQL container is running:
   ```powershell
   docker ps
   ```
3. If not running, start it:
   ```powershell
   docker start certgen_postgres
   ```

### Login Not Working

1. Ensure the database is seeded:
   ```powershell
   cd backend
   npx prisma db seed
   ```
2. Verify credentials: `john@example.com` / `password123`
3. Check backend is running at http://localhost:3001

### CORS Errors in Browser Console

Ensure the backend CORS configuration includes your frontend URL. The backend should allow `http://localhost:5173`.

---

## 📡 API Endpoints

### Authentication
| Method | Endpoint | Description |
|--------|----------|-------------|
| POST | `/auth/register` | Register new user |
| POST | `/auth/login` | Login and get tokens |
| POST | `/auth/refresh` | Refresh access token |
| POST | `/auth/logout` | Logout |
| GET | `/auth/me` | Get current user |

### Organizations
| Method | Endpoint | Description |
|--------|----------|-------------|
| GET | `/organizations` | List user's organizations |
| POST | `/organizations` | Create organization |
| GET | `/organizations/:orgId` | Get organization details |
| PUT | `/organizations/:orgId` | Update organization |
| GET | `/organizations/:orgId/members` | List members |
| POST | `/organizations/:orgId/invite` | Invite member |

### Templates
| Method | Endpoint | Description |
|--------|----------|-------------|
| GET | `/organizations/:orgId/templates` | List templates |
| POST | `/organizations/:orgId/templates` | Create template |
| GET | `/organizations/:orgId/templates/:id` | Get template |
| PUT | `/organizations/:orgId/templates/:id` | Update template |
| DELETE | `/organizations/:orgId/templates/:id` | Delete template |

### Batches
| Method | Endpoint | Description |
|--------|----------|-------------|
| GET | `/organizations/:orgId/batches` | List batches |
| POST | `/organizations/:orgId/batches` | Create batch |
| GET | `/organizations/:orgId/batches/:id` | Get batch details |
| POST | `/organizations/:orgId/batches/:id/generate` | Generate certificates |
| POST | `/organizations/:orgId/batches/:id/send-emails` | Send emails |

### Certificates
| Method | Endpoint | Description |
|--------|----------|-------------|
| GET | `/organizations/:orgId/certificates` | List certificates |
| GET | `/organizations/:orgId/certificates/:id` | Get certificate |
| POST | `/organizations/:orgId/certificates/:id/send` | Send email |

### Public (No Auth Required)
| Method | Endpoint | Description |
|--------|----------|-------------|
| GET | `/public/verify/:certificateId` | Verify certificate |

### Analytics
| Method | Endpoint | Description |
|--------|----------|-------------|
| GET | `/organizations/:orgId/analytics/overview` | Dashboard analytics |

---

## 📄 Sample CSV Format for Batch Import

```csv
recipientName,recipientEmail,courseName
John Doe,john.doe@example.com,Web Development Bootcamp
Jane Smith,jane.smith@example.com,Web Development Bootcamp
Bob Wilson,bob.wilson@example.com,Web Development Bootcamp
```

Required columns:
- `recipientName` - Full name of the certificate recipient
- `recipientEmail` - Email address for delivery

Optional columns:
- `courseName` - Name of the course/event
- Any additional custom fields configured in your template

---

## 🚀 Quick Start Summary

```powershell
# 1. Start Docker Desktop

# 2. Start PostgreSQL
docker run --name certgen_postgres -e POSTGRES_USER=certgen -e POSTGRES_PASSWORD=certgen123 -e POSTGRES_DB=certgen -p 5433:5432 -d postgres:15

# 3. Setup and start backend
cd backend
npm install
npx prisma migrate dev
npx prisma db seed
npm run dev

# 4. In a new terminal - Setup and start frontend
cd frontend
npm install
npm run dev

# 5. Open browser to http://localhost:5173
# 6. Login with: john@example.com / password123
```

---

## ⚡ Easy Start (After Initial Setup)

Once you've completed the initial setup, you can start both servers easily using the provided PowerShell script:

### Option 1: Using the Startup Script

1. **Right-click** on `start-dev.ps1` in the project root
2. Select **"Run with PowerShell"**

Or run from terminal:
```powershell
.\start-dev.ps1
```

This script will:
- Kill any existing processes on ports 3001 and 5173
- Start the backend server in a new window
- Start the frontend server in a new window
- Display the URLs and test credentials

### Option 2: Manual Start

**Terminal 1 - Backend:**
```powershell
cd backend
npm run dev
```

**Terminal 2 - Frontend:**
```powershell
cd frontend
npm run dev
```

---

## 🎬 Demo Walkthrough

Follow these steps to demonstrate all features of the application:

### 1. Login and Dashboard

1. Open **http://localhost:5173**
2. Login with: `john@example.com` / `password123`
3. You'll see the **Dashboard** with analytics overview
4. Notice the organization selector in the sidebar - John has access to **Tech Academy** and **Education Institute**

### 2. View and Create Templates

1. Click **Templates** in the sidebar
2. You'll see existing templates like "Professional Certificate" and "Data Science Certificate"
3. Click **Create Template** to design a new one:
   - Enter a name (e.g., "Workshop Completion")
   - Add custom fields in the template settings
   - Configure layout options
   - Click **Save Template**

### 3. Create a Certificate Batch

1. Click **Batches** in the sidebar
2. Click **Create Batch**
3. Fill in the batch details:
   - **Name:** "December Workshop Participants"
   - **Template:** Select a template
   - **Recipients:** Upload a CSV file or enter manually:
     ```csv
     recipientName,recipientEmail
     Alice Johnson,alice@example.com
     Bob Smith,bob@example.com
     Charlie Brown,charlie@example.com
     ```
4. Click **Create Batch**

### 4. Generate Certificates

1. Click on the batch you just created
2. You'll see the batch details with recipient list
3. Click **Generate Certificates**
4. Wait for processing to complete
5. Certificates are now created as PDFs

### 5. Send Certificates via Email

1. From the batch detail page, click **Send All Emails**
2. Or select specific certificates and click **Send Selected**
3. Recipients will receive their certificates via email

> **Note:** Email requires SMTP configuration in `backend/.env`

### 6. View Individual Certificates

1. Click **Certificates** in the sidebar
2. Browse all certificates across batches
3. Click on a certificate to view details
4. Download the PDF or copy the verification link

### 7. Public Verification

1. From any certificate detail, copy the **Verification URL**
2. Open it in an incognito/private browser window (not logged in)
3. The public verification page shows:
   - Recipient name
   - Certificate details
   - Issue date
   - Verification status ✅

### 8. Analytics Dashboard

1. Click **Dashboard** in the sidebar
2. View organization-wide analytics:
   - Total certificates issued
   - Email delivery status
   - Verification counts
   - Trend charts over time

### 9. Switch Organizations

1. Click the organization name in the sidebar
2. Switch to **Education Institute** (John's second org)
3. Notice the data changes - different templates, batches, certificates

### 10. Admin Features

1. Logout and login as `admin@example.com` / `password123`
2. Admin has access to **Globant** organization
3. Admin can create new organizations and invite members

---

## 📱 Screenshots

### Dashboard
The dashboard shows organization analytics with certificate counts, verification stats, and trend charts.

### Template Designer
Create custom certificate templates with drag-and-drop fields, custom colors, fonts, and logos.

### Batch Processing
Upload CSV files with recipient data, preview certificates, and generate in bulk.

### Public Verification
Recipients and third parties can verify certificate authenticity via unique URL or QR code.

---

## 🔐 Security Features

- **JWT Authentication** - Secure token-based auth with refresh tokens
- **Role-Based Access Control** - Owner, Editor, Viewer roles per organization
- **Organization Isolation** - Complete data isolation between tenants
- **Input Validation** - Server-side validation on all endpoints
- **CORS Protection** - Restricted cross-origin requests

---

## 📧 Email Configuration (Optional)

To enable email delivery, configure SMTP in `backend/.env`:

### Gmail Setup
1. Enable 2-Factor Authentication on your Google account
2. Generate an App Password: Google Account → Security → App Passwords
3. Use the app password in `SMTP_PASS`

```env
SMTP_HOST=smtp.gmail.com
SMTP_PORT=587
SMTP_USER=your-email@gmail.com
SMTP_PASS=your-16-character-app-password
EMAIL_FROM="Certificate Generator <your-email@gmail.com>"
```

### Other Providers
- **SendGrid:** Use `smtp.sendgrid.net` with API key
- **Mailgun:** Use `smtp.mailgun.org`
- **AWS SES:** Use appropriate regional endpoint

---

## 🛠️ Development Tips

### Hot Reload
Both backend and frontend support hot reload - changes are reflected immediately without restarting servers.

### Prisma Studio
View and edit database records directly:
```powershell
cd backend
npx prisma studio
```
Opens at http://localhost:5555

### Database Reset
To start fresh with clean data:
```powershell
cd backend
npx prisma migrate reset
npx prisma db seed
```

### API Testing
Test API endpoints directly:
```powershell
# Login and get token
$body = '{"email":"john@example.com","password":"password123"}'
$response = Invoke-RestMethod -Uri "http://localhost:3001/auth/login" -Method POST -ContentType "application/json" -Body $body
$token = $response.accessToken

# Use token for authenticated requests
Invoke-RestMethod -Uri "http://localhost:3001/organizations" -Headers @{Authorization="Bearer $token"}
```

---

## 🤝 Contributing

1. Fork the repository
2. Create a feature branch: `git checkout -b feature/amazing-feature`
3. Commit changes: `git commit -m 'Add amazing feature'`
4. Push to branch: `git push origin feature/amazing-feature`
5. Open a Pull Request

---

## License

MIT License
