require('dotenv').config();
process.env.JWT_SECRET = process.env.JWT_SECRET || 'fallback-secret';
const express = require('express');
const cors = require('cors');
const path = require('path');
const fs = require('fs');
const jwt = require('jsonwebtoken');

const {
  requestAuditLogger,
  securityAndRateLimiter,
  globalErrorHandler,
  verifyToken,
} = require('./src/middleware/authMiddleware');
const { initCronJobs } = require('./src/config/cronJobs');

// Controllers (5 Core Backend Modules)
const publicController = require('./src/controllers/publicController');
const authController = require('./src/controllers/authController');
const scheduleController = require('./src/controllers/scheduleController');
const bookingController = require('./src/controllers/bookingController');
const qrController = require('./src/controllers/qrController');

const app = express();

// Global Middleware
app.use(cors());
app.use(express.json());
app.use(requestAuditLogger);
app.use(securityAndRateLimiter);
app.use((req, _res, next) => {
  const authHeader = req.headers.authorization;
  if (authHeader && authHeader.startsWith('Bearer ')) {
    try {
      req.user = jwt.verify(authHeader.split(' ')[1], process.env.JWT_SECRET);
    } catch {
      // fall through to body/query userId if token cannot be decoded
    }
  }
  if (!req.user) {
    const uid = req.body?.userId || req.query?.userId;
    if (uid) req.user = { id: Number(uid) };
  }
  next();
});

// Serve the middle apiBridge.js file to the frontend
app.get('/apiBridge.js', (req, res) => {
  res.sendFile(path.join(__dirname, '..', 'apiBridge.js'));
});

// Serve frontend folder if it exists
const frontendPath = path.join(__dirname, '..', 'frontend');
if (fs.existsSync(frontendPath)) {
  app.use(express.static(frontendPath));
}

// ============================================================================
// MODULE 1: PUBLIC CONTENT & DYNAMIC VENUE STATES
// ============================================================================
app.get('/api/public/facilities', publicController.getPublicFacilities);
app.patch('/api/public/facilities/:id/state', publicController.updateVenueState);
app.post('/api/public/seed', publicController.seedInitialFacilities);

// ============================================================================
// MODULE 2: AUTHENTICATION & ROLE PROVISIONING
// ============================================================================
app.post('/api/auth/register', authController.register);
app.post('/api/auth/login', authController.login);
app.get('/api/auth/me', verifyToken, authController.me);


// ============================================================================
// MODULE 3: AVAILABILITY ENGINE, TOURNAMENT BLOCKS & WAITLIST
// ============================================================================
app.get('/api/schedules/:facilityId', scheduleController.getFacilitySchedules);
app.post('/api/schedules/admin/add', scheduleController.addScheduleSlot);
app.post('/api/schedules/admin/tournament-block', scheduleController.blockSchedulesForTournament);
app.post('/api/schedules/waitlist', scheduleController.joinWaitlist);

// ============================================================================
// MODULE 4: 5-MIN SLOT HOLD, CHECKOUT, PRICING & CANCELLATIONS
// ============================================================================
app.post('/api/bookings/hold', bookingController.holdSlotForFiveMinutes);
app.post('/api/bookings/checkout', bookingController.createBookingAndCheckout);
app.get('/api/bookings/my-bookings', bookingController.getUserBookings);
app.delete('/api/bookings/:bookingId/cancel', bookingController.cancelBooking);

// ============================================================================
// MODULE 5: CRYPTOGRAPHIC QR PASSES, TURNSTILE CHECK-IN, SOS & ANALYTICS
// ============================================================================
app.get('/api/bookings/ticket/:bookingId', qrController.generateBookingQRCode);
app.post('/api/bookings/check-in', qrController.verifyAndCheckIn);
app.post('/api/operations/sos', qrController.triggerEmergencySOS);
app.patch('/api/operations/tasks/:taskId/resolve', qrController.resolveStaffTask);
app.get('/api/operations/analytics', qrController.getOperationsAndFinanceDashboard);

// Root Backend Status Endpoint (shows when frontend is removed or via /api/status)
app.get(['/', '/api/status'], (req, res) => {
  res.status(200).json({
    system: 'TripleG1D Multi-Campus Facility Booking Engine (REST API)',
    status: 'ONLINE',
    campuses: ['GIU', 'GUC', 'BERLIN'],
    bridgeUrl: 'http://localhost:5000/apiBridge.js',
    endpoints: {
      facilities: 'GET /api/public/facilities',
      login: 'POST /api/auth/login',
      register: 'POST /api/auth/register',
      schedules: 'GET /api/schedules/:facilityId',
      holdSlot: 'POST /api/bookings/hold',
      checkout: 'POST /api/bookings/checkout',
      analytics: 'GET /api/operations/analytics',
    },
  });
});

// Global Error Handler
app.use(globalErrorHandler);

// Start Automated Background Cron Jobs & Express Server
initCronJobs();

const PORT = process.env.PORT || 5000;
app.listen(PORT, () => {
  console.log(`🚀 TripleG1D Backend Server running on http://localhost:${PORT}`);
});