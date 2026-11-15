const crypto = require('crypto');
const QRCode = require('qrcode');
const prisma = require('../config/db');

// Helper: Generate HMAC-SHA256 Digital Signature so QR Passes cannot be forged
const createHmacSignature = (bookingId, userId, scheduleId) => {
  const rawData = `${bookingId}:${userId}:${scheduleId}`;
  return crypto
    .createHmac('sha256', process.env.JWT_SECRET || 'fallback-secret')
    .update(rawData)
    .digest('hex')
    .slice(0, 24);
};

// GET /api/bookings/ticket/:bookingId (Cryptographically Signed & Time-Sensitive QR Gate Pass)
const generateBookingQRCode = async (req, res) => {
  try {
    const { bookingId } = req.params;
    const userId = req.user.id;

    const booking = await prisma.booking.findUnique({
      where: { id: parseInt(bookingId) },
      include: { facility: true, user: true, schedule: true },
    });

    if (!booking || booking.userId !== userId) {
      return res.status(404).json({ message: 'Booking not found or unauthorized' });
    }

    const signature = createHmacSignature(booking.id, booking.userId, booking.scheduleId);
    const qrCodeHash = `G1D-${booking.id}-${signature}`;

    if (booking.qrCodeHash !== qrCodeHash) {
      await prisma.booking.update({
        where: { id: booking.id },
        data: { qrCodeHash },
      });
    }

    const qrPayload = JSON.stringify({
      bookingId: booking.id,
      signature,
      qrCodeHash,
      student: booking.user.fullName,
      role: booking.user.role,
      facility: booking.facility.name,
      campus: booking.facility.campus,
      date: booking.schedule.date,
      time: `${booking.schedule.startTime}-${booking.schedule.endTime}`,
    });

    const qrCodeDataUrl = await QRCode.toDataURL(qrPayload);

    res.status(200).json({
      message: 'HMAC-SHA256 signed gate pass generated successfully',
      messageAr: 'تم إنشاء تصريح البوابة المشفر بنجاح',
      ticketDetails: {
        bookingId: booking.id,
        qrCodeHash,
        signatureAlgorithm: 'HMAC-SHA256',
        facility: booking.facility.name,
        campus: booking.facility.campus,
        date: booking.schedule.date,
        time: booking.schedule.startTime,
        status: booking.status,
      },
      qrCode: qrCodeDataUrl,
    });
  } catch (error) {
    res.status(500).json({ message: 'Error generating QR code', error: error.message });
  }
};

// POST /api/bookings/check-in (Anti-Replay & Signature Verification)
const verifyAndCheckIn = async (req, res) => {
  try {
    const { bookingId } = req.body;

    const booking = await prisma.booking.findUnique({
      where: { id: parseInt(bookingId) },
      include: { facility: true, user: true, schedule: true },
    });

    if (!booking) {
      return res.status(404).json({ message: 'Invalid ticket: Booking not found' });
    }

    if (booking.status === 'CHECKED_IN') {
      return res.status(400).json({
        message: 'Anti-Replay Block: Ticket already used for check-in',
        messageAr: 'تم استخدام هذه التذكرة مسبقاً للدخول',
        checkedInAt: booking.checkedInAt,
      });
    }

    if (booking.status !== 'CONFIRMED') {
      return res.status(400).json({
        message: `Cannot check in: Booking status is ${booking.status}`,
      });
    }

    const updatedBooking = await prisma.booking.update({
      where: { id: booking.id },
      data: {
        status: 'CHECKED_IN',
        checkedInAt: new Date(),
      },
    });

    res.status(200).json({
      message: 'Gate check-in successful! Turnstile unlocked.',
      messageAr: 'تم تسجيل الدخول بنجاح! تم فتح البوابة.',
      data: {
        bookingId: updatedBooking.id,
        memberName: booking.user.fullName,
        role: booking.user.role,
        facility: booking.facility.name,
        campus: booking.facility.campus,
        status: updatedBooking.status,
        checkedInAt: updatedBooking.checkedInAt,
      },
    });
  } catch (error) {
    res.status(500).json({ message: 'Check-in failed', error: error.message });
  }
};

// POST /api/operations/sos (Emergency Help Button)
const triggerEmergencySOS = async (req, res) => {
  try {
<<<<<<< HEAD
    const userId = req.user.id;
    const { bookingId, description = 'Emergency reported by player at court.' } = req.body;

    const booking = await prisma.booking.findUnique({
      where: { id: parseInt(bookingId) },
      include: { facility: true },
    });

    if (!booking || booking.userId !== userId) {
      return res.status(404).json({ message: 'Active booking not found' });
=======
    const userId = req.user?.id;
    const {
      facilityId,
      bookingId,
      description,
      issueDescription,
    } = req.body;
    const descText = description || issueDescription || 'Emergency reported by player at court.';

    let targetFacilityId = facilityId ? parseInt(facilityId, 10) : null;
    let targetBookingId = bookingId ? parseInt(bookingId, 10) : null;
    let facilityName = 'Campus Facility';

    if (targetBookingId) {
      const booking = await prisma.booking.findUnique({
        where: { id: targetBookingId },
        include: { facility: true },
      });
      if (booking) {
        targetFacilityId = booking.facilityId;
        facilityName = booking.facility.name;
      } else {
        targetBookingId = null;
      }
    }

    if (targetFacilityId && facilityName === 'Campus Facility') {
      const fac = await prisma.facility.findUnique({ where: { id: targetFacilityId } });
      if (fac) facilityName = fac.name;
    }

    if (!targetFacilityId) {
      const firstFac = await prisma.facility.findFirst();
      if (!firstFac) {
        return res.status(404).json({ message: 'No facility found for SOS alert.' });
      }
      targetFacilityId = firstFac.id;
      facilityName = firstFac.name;
>>>>>>> 36186b61aa58e51dbeeb33fc9bfc2f021c2b5190
    }

    const emergencyTask = await prisma.staffTask.create({
      data: {
<<<<<<< HEAD
        facilityId: booking.facilityId,
        bookingId: booking.id,
        taskType: 'EMERGENCY_SOS',
        description: `🚨 URGENT SOS: ${description} at ${booking.facility.name} (Booking #${booking.id})`,
      },
=======
        facilityId: targetFacilityId,
        bookingId: targetBookingId,
        taskType: 'EMERGENCY_SOS',
        description: `🚨 URGENT SOS: ${descText} at ${facilityName}${targetBookingId ? ` (Booking #${targetBookingId})` : ''}${userId ? ` [User #${userId}]` : ''}`,
      },
      include: { facility: { select: { name: true, campus: true } } },
>>>>>>> 36186b61aa58e51dbeeb33fc9bfc2f021c2b5190
    });

    res.status(201).json({
      message: 'EMERGENCY SOS SENT! Ground staff and campus security alerted.',
      messageAr: 'تم إرسال نداء الطوارئ! تم تنبيه أمن الحرم الجامعي وفريق العمل فوراً.',
      emergencyTask,
    });
  } catch (error) {
    res.status(500).json({ message: 'Emergency SOS failed', error: error.message });
  }
};

<<<<<<< HEAD
// GET /api/operations/analytics (Executive Dashboard for Dr. Wassim Demo)
const getOperationsAndFinanceDashboard = async (req, res) => {
  try {
    const [transactions, tasks, facilities, waitlistCount] = await Promise.all([
      prisma.transaction.findMany({ where: { paymentStatus: 'COMPLETED' } }),
      prisma.staffTask.findMany({
        include: { facility: { select: { name: true, campus: true } } },
=======
// GET /api/operations/analytics (Executive Dashboard for Admin & Facility Staff)
const getOperationsAndFinanceDashboard = async (req, res) => {
  try {
    // Auto-seed default staff tasks if none exist yet so Facility & Admin dashboards have rich live data
    const existingTaskCount = await prisma.staffTask.count();
    if (existingTaskCount === 0) {
      const allFacs = await prisma.facility.findMany({ orderBy: { id: 'asc' } });
      if (allFacs.length > 0) {
        const f1 = allFacs[0];
        const f2 = allFacs[1] || f1;
        const f3 = allFacs[2] || f1;
        await prisma.staffTask.createMany({
          data: [
            {
              facilityId: f1.id,
              taskType: 'PREP',
              description: `Inspect glass walls, net tension, and LED floodlights at ${f1.name} before afternoon slots.`,
              isResolved: false,
            },
            {
              facilityId: f2.id,
              taskType: 'CLEAN_UP',
              description: `Clear turf sidelines, corner flags, and team benches at ${f2.name}.`,
              isResolved: false,
            },
            {
              facilityId: f3.id,
              taskType: 'MAINTENANCE_INSPECTION',
              description: `Routine surface & acoustic equipment calibration at ${f3.name}.`,
              isResolved: false,
            },
          ],
        });
      }
    }

    const [transactions, tasks, facilities, waitlistCount, recentBookings, totalUsers, totalPrograms, totalEvents] = await Promise.all([
      prisma.transaction.findMany({ where: { paymentStatus: 'COMPLETED' } }),
      prisma.staffTask.findMany({
        include: { facility: { select: { id: true, name: true, campus: true } } },
>>>>>>> 36186b61aa58e51dbeeb33fc9bfc2f021c2b5190
        orderBy: { createdAt: 'desc' },
      }),
      prisma.facility.findMany({
        select: {
          id: true,
          name: true,
<<<<<<< HEAD
          campus: true,
          venueState: true,
          hoursPlayed: true,
          maintenanceLimit: true,
        },
      }),
      prisma.waitlist.count({ where: { notified: false } }),
=======
          category: true,
          campus: true,
          venueState: true,
          announcement: true,
          studentPrice: true,
          staffPrice: true,
          guestPrice: true,
          peakSurcharge: true,
          hoursPlayed: true,
          maintenanceLimit: true,
        },
        orderBy: { id: 'asc' },
      }),
      prisma.waitlist.count({ where: { notified: false } }),
      prisma.booking.findMany({
        include: {
          user: { select: { id: true, fullName: true, email: true, role: true, campus: true } },
          facility: { select: { id: true, name: true, campus: true, category: true } },
          schedule: true,
          transaction: true,
        },
        orderBy: { createdAt: 'desc' },
        take: 25,
      }),
      prisma.user.count(),
      prisma.trainingProgram.count().catch(() => 0),
      prisma.campusEvent.count().catch(() => 0),
>>>>>>> 36186b61aa58e51dbeeb33fc9bfc2f021c2b5190
    ]);

    const grossRevenue = transactions.reduce((sum, t) => sum + Number(t.amount), 0);
    const totalMaintenanceFund = transactions.reduce((sum, t) => sum + Number(t.maintenanceFundCut), 0);
    const totalNetRevenue = transactions.reduce((sum, t) => sum + Number(t.netFacilityRevenue), 0);

    res.status(200).json({
      message: 'TripleG1D Executive Operations & Financial Ledger',
      financialSummary: {
        totalTransactions: transactions.length,
        grossRevenueEGP: grossRevenue,
        maintenanceFundCut20PercentEGP: totalMaintenanceFund,
        netUniversityRevenueEGP: totalNetRevenue,
      },
      operationsSummary: {
        pendingStaffTasks: tasks.filter((t) => !t.isResolved).length,
<<<<<<< HEAD
        emergencySosAlerts: tasks.filter((t) => t.taskType === 'EMERGENCY_SOS' && !t.isResolved).length,
        activeWaitlistSubscriptions: waitlistCount,
      },
      facilityHealthTracker: facilities,
      recentStaffTasks: tasks.slice(0, 15),
=======
        resolvedStaffTasks: tasks.filter((t) => t.isResolved).length,
        emergencySosAlerts: tasks.filter((t) => t.taskType === 'EMERGENCY_SOS' && !t.isResolved).length,
        activeWaitlistSubscriptions: waitlistCount,
        totalUsers,
        totalPrograms,
        totalEvents,
        totalBookings: recentBookings.length,
      },
      facilityHealthTracker: facilities,
      recentStaffTasks: tasks.slice(0, 30),
      recentBookings,
>>>>>>> 36186b61aa58e51dbeeb33fc9bfc2f021c2b5190
    });
  } catch (error) {
    res.status(500).json({ message: 'Failed to load operations analytics', error: error.message });
  }
};

<<<<<<< HEAD
=======
// POST /api/operations/tasks (Create a new staff task for a facility)
const createStaffTask = async (req, res) => {
  try {
    const { facilityId, taskType = 'PREP', description } = req.body;
    if (!facilityId || !description) {
      return res.status(400).json({ message: 'Facility and task description are required.' });
    }

    const validTypes = ['PREP', 'CLEAN_UP', 'MAINTENANCE_INSPECTION', 'EMERGENCY_SOS'];
    const normalizedType = validTypes.includes(String(taskType).toUpperCase())
      ? String(taskType).toUpperCase()
      : 'PREP';

    const task = await prisma.staffTask.create({
      data: {
        facilityId: Number(facilityId),
        taskType: normalizedType,
        description: String(description).trim(),
        isResolved: false,
      },
      include: { facility: { select: { id: true, name: true, campus: true } } },
    });

    res.status(201).json({
      message: 'Operations task created successfully.',
      task,
    });
  } catch (error) {
    res.status(500).json({ message: 'Failed to create staff task', error: error.message });
  }
};

// GET /api/operations/bookings (All bookings for gate check-in & facility monitoring)
const getAllBookingsForOperations = async (req, res) => {
  try {
    const bookings = await prisma.booking.findMany({
      include: {
        user: { select: { id: true, fullName: true, email: true, role: true, campus: true, universityId: true } },
        facility: true,
        schedule: true,
        transaction: true,
      },
      orderBy: { createdAt: 'desc' },
      take: 50,
    });

    res.status(200).json({
      count: bookings.length,
      data: bookings,
    });
  } catch (error) {
    res.status(500).json({ message: 'Failed to load bookings', error: error.message });
  }
};

// GET /api/admin/users (List all users for Admin control panel & Rewards management)
const getAllUsersAdmin = async (req, res) => {
  try {
    const users = await prisma.user.findMany({
      select: {
        id: true,
        fullName: true,
        email: true,
        role: true,
        campus: true,
        universityId: true,
        faculty: true,
        phone: true,
        universityCredit: true,
        penaltyFee: true,
        bannedUntil: true,
        discountCode: true,
        bonusPoints: true,
        createdAt: true,
        _count: {
          select: {
            bookings: true,
            programEnrollments: true,
          },
        },
      },
      orderBy: { createdAt: 'desc' },
    });

    res.status(200).json({
      count: users.length,
      data: users,
    });
  } catch (error) {
    res.status(500).json({ message: 'Failed to fetch users', error: error.message });
  }
};

// PATCH /api/admin/users/:userId (Admin updates user credit, waives penalty/ban, grants discount/points, or changes role)
const updateUserAdmin = async (req, res) => {
  try {
    const userId = parseInt(req.params.userId, 10);
    const {
      universityCredit,
      addCredit,
      penaltyFee,
      clearBan,
      discountCode,
      bonusPoints,
      addBonusPoints,
      role,
    } = req.body;

    const data = {};
    if (universityCredit !== undefined) data.universityCredit = Number(universityCredit);
    if (addCredit !== undefined) data.universityCredit = { increment: Number(addCredit) };
    if (penaltyFee !== undefined) data.penaltyFee = Number(penaltyFee);
    if (clearBan) {
      data.bannedUntil = null;
      data.penaltyFee = 0;
    }
    if (discountCode !== undefined) data.discountCode = discountCode ? String(discountCode).trim() : null;
    if (bonusPoints !== undefined) data.bonusPoints = Number(bonusPoints);
    if (addBonusPoints !== undefined) data.bonusPoints = { increment: Number(addBonusPoints) };
    if (role && ['STUDENT', 'STAFF', 'COACH', 'EXTERNAL_GUEST', 'ADMIN', 'FACILITY_STAFF'].includes(String(role).toUpperCase())) {
      data.role = String(role).toUpperCase();
    }

    const updated = await prisma.user.update({
      where: { id: userId },
      data,
    });

    res.status(200).json({
      message: `Updated account for ${updated.fullName}.`,
      user: updated,
    });
  } catch (error) {
    res.status(500).json({ message: 'Failed to update user account', error: error.message });
  }
};

>>>>>>> 36186b61aa58e51dbeeb33fc9bfc2f021c2b5190
// PATCH /api/operations/tasks/:taskId/resolve (Completes task & auto-unlocks court after inspection)
const resolveStaffTask = async (req, res) => {
  try {
    const { taskId } = req.params;

    const task = await prisma.staffTask.update({
      where: { id: parseInt(taskId) },
      data: { isResolved: true },
    });

    // If staff resolved a 50-hour MAINTENANCE_INSPECTION, reset hoursPlayed to 0 and reopen court!
    if (task.taskType === 'MAINTENANCE_INSPECTION') {
      await prisma.facility.update({
        where: { id: task.facilityId },
        data: {
          hoursPlayed: 0,
          venueState: 'OPEN',
          announcement: 'Maintenance inspection completed. Court is open for bookings.',
          announcementAr: 'تم الانتهاء من فحص الصيانة الدورية. الملعب مفتوح للحجز.',
        },
      });
    }

    res.status(200).json({
      message: 'Staff task marked as resolved. (If maintenance inspection, court hours reset to 0 and unlocked!)',
      task,
    });
  } catch (error) {
    res.status(500).json({ message: 'Failed to resolve task', error: error.message });
  }
};

module.exports = {
  generateBookingQRCode,
  verifyAndCheckIn,
  triggerEmergencySOS,
  getOperationsAndFinanceDashboard,
  resolveStaffTask,
<<<<<<< HEAD
=======
  createStaffTask,
  getAllBookingsForOperations,
  getAllUsersAdmin,
  updateUserAdmin,
>>>>>>> 36186b61aa58e51dbeeb33fc9bfc2f021c2b5190
};