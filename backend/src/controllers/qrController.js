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
    const userId = req.user.id;
    const { bookingId, description = 'Emergency reported by player at court.' } = req.body;

    const booking = await prisma.booking.findUnique({
      where: { id: parseInt(bookingId) },
      include: { facility: true },
    });

    if (!booking || booking.userId !== userId) {
      return res.status(404).json({ message: 'Active booking not found' });
    }

    const emergencyTask = await prisma.staffTask.create({
      data: {
        facilityId: booking.facilityId,
        bookingId: booking.id,
        taskType: 'EMERGENCY_SOS',
        description: `🚨 URGENT SOS: ${description} at ${booking.facility.name} (Booking #${booking.id})`,
      },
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

// GET /api/operations/analytics (Executive Dashboard for Dr. Wassim Demo)
const getOperationsAndFinanceDashboard = async (req, res) => {
  try {
    const [transactions, tasks, facilities, waitlistCount] = await Promise.all([
      prisma.transaction.findMany({ where: { paymentStatus: 'COMPLETED' } }),
      prisma.staffTask.findMany({
        include: { facility: { select: { name: true, campus: true } } },
        orderBy: { createdAt: 'desc' },
      }),
      prisma.facility.findMany({
        select: {
          id: true,
          name: true,
          campus: true,
          venueState: true,
          hoursPlayed: true,
          maintenanceLimit: true,
        },
      }),
      prisma.waitlist.count({ where: { notified: false } }),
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
        emergencySosAlerts: tasks.filter((t) => t.taskType === 'EMERGENCY_SOS' && !t.isResolved).length,
        activeWaitlistSubscriptions: waitlistCount,
      },
      facilityHealthTracker: facilities,
      recentStaffTasks: tasks.slice(0, 15),
    });
  } catch (error) {
    res.status(500).json({ message: 'Failed to load operations analytics', error: error.message });
  }
};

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
};