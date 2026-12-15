# CraftSlot

Appointment booking web application built with Node.js, Express, MySQL, bcrypt, and React.

## Features
- Customer and provider registration and login (`bcrypt` password hashing + JWT)
- Provider profiles, service listings, and pricing management
- Weekly working hours and blocked-date management
- Appointment booking requests, confirmations, completions, and cancellations
- Booking conflict validation to prevent double-booked time slots

## Setup

### 1. Configure Environment
Edit `backend/.env` with your MySQL credentials:
```env
PORT=5000
CLIENT_URL=http://localhost:5173
DB_HOST=127.0.0.1
DB_PORT=3306
DB_USER=root
DB_PASSWORD="your_mysql_password"
DB_NAME=craftslot_db
JWT_SECRET=change_me
```

### 2. Initialize and Seed the Database
```powershell
cd backend
npm run db:init
npm run db:seed
```

### 3. Start the Backend
```powershell
cd backend
npm run dev
```

### 4. Start the Frontend
```powershell
cd frontend/bookingplatform
npm run dev
```

## Sample Accounts
Password for seeded accounts: `Password123!`
- Customer: `amara@example.com`
- Tutor: `chinedu.tutor@example.com`
- Barber: `marcus.cuts@example.com`
- Photographer: `zainab.lens@example.com`
