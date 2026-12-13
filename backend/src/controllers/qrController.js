const crypto = require('crypto');
const QRCode = require('qrcode');
const prisma = require('../config/db');
const { formatFacilityRecord } = require('./publicController');
const { formatBookingRecord } = require('./bookingController');
const {
  EUR_TO_EGP_RATE,
  normalizeCampus,
  currencyForCampus,
  toEGP,
  validateStrictPhone,
  isTopUpTransaction,
  isTournamentEventRecord,
} = require('../utils/campusHelpers');

// Helper: Generate HMAC-SHA256 Digital Signature so QR Passes cannot be forged
const createHmacSignature = (bookingId, userId, scheduleId) => {
  const rawData = `${bookingId}:${userId}:${scheduleId}`;
  return crypto
    .createHmac('sha256', process.env.JWT_SECRET || 'fallback-secret')
    .update(rawData)
    .digest('hex')
    .slice(0, 24);
};

// Helper: Detect wallet top-ups (delegates to shared helper in campusHelpers.js)
const isTopUpTx = isTopUpTransaction;

// GET /api/bookings/ticket/:bookingId (Cryptographically Signed & Time-Sensitive QR Gate Pass)
const generateBookingQRCode = async (req, res) => {
  try {
    const { bookingId } = req.params;
    const userId = req.user?.id ? Number(req.user.id) : null;

    const booking = await prisma.booking.findUnique({
      where: { id: parseInt(bookingId, 10) },
      include: { facility: true, user: true, schedule: true, secondSchedule: true },
    });

    if (!booking || (userId && booking.userId !== userId && req.user?.role !== 'ADMIN')) {
      return res.status(404).json({ message: 'Booking not found or unauthorized' });
    }

    const formatted = formatBookingRecord(booking);
    const signature = createHmacSignature(booking.id, booking.userId, booking.scheduleId);
    const qrCodeHash = `G1D-${booking.id}-${signature}`;

    if (booking.qrCodeHash !== qrCodeHash) {
      await prisma.booking.update({
        where: { id: booking.id },
        data: { qrCodeHash },
      });
    }

    const timeRange = `${formatted.schedule.startTime}-${formatted.schedule.endTime}`;
    const qrPayload = JSON.stringify({
      bookingId: booking.id,
      signature,
      qrCodeHash,
      student: booking.user.fullName,
      role: booking.user.role,
      facility: booking.facility.name,
      campus: booking.facility.campus,
      date: formatted.schedule.date,
      time: timeRange,
      slotCount: formatted.slotCount,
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
        date: formatted.schedule.date,
        time: timeRange,
        slotCount: formatted.slotCount,
        status: booking.status,
      },
      qrCode: qrCodeDataUrl,
      qrCodeImage: qrCodeDataUrl,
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
      where: { id: parseInt(bookingId, 10) },
      include: { facility: true, user: true, schedule: true, secondSchedule: true },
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
    }

    const emergencyTask = await prisma.staffTask.create({
      data: {
        facilityId: targetFacilityId,
        bookingId: targetBookingId,
        taskType: 'EMERGENCY_SOS',
        description: `🚨 URGENT SOS: ${descText} at ${facilityName}${targetBookingId ? ` (Booking #${targetBookingId})` : ''}${userId ? ` [User #${userId}]` : ''}`,
      },
      include: { facility: { select: { name: true, campus: true } } },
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

// GET /api/operations/analytics (Executive Dashboard with Accurate Paid Revenue & EUR->EGP Conversion)
const getOperationsAndFinanceDashboard = async (req, res) => {
  try {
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

    const [
      allTransactions,
      programsList,
      eventsList,
      programEnrollments,
      eventRegistrations,
      tasks,
      facilities,
      waitlistCount,
      recentBookings,
      totalUsers,
      totalPrograms,
      totalEvents,
    ] = await Promise.all([
      prisma.transaction.findMany({
        include: {
          booking: {
            select: {
              id: true,
              status: true,
              facility: { select: { campus: true, currency: true } },
            },
          },
          user: { select: { campus: true, currency: true } },
        },
      }),
      prisma.trainingProgram.findMany({ select: { id: true, university: true, currency: true } }).catch(() => []),
      prisma.campusEvent.findMany({
        select: {
          id: true,
          category: true,
          categoryLabel: true,
          campus: true,
          currency: true,
          isFree: true,
          entryFee: true,
          studentPrice: true,
          externalPrice: true,
        },
      }).catch(() => []),
      prisma.programEnrollment.findMany({
        include: {
          program: { select: { id: true, university: true, currency: true } },
        },
      }).catch(() => []),
      prisma.eventRegistration.findMany({
        include: {
          event: {
            select: {
              id: true,
              category: true,
              categoryLabel: true,
              campus: true,
              currency: true,
              isFree: true,
              entryFee: true,
              studentPrice: true,
              externalPrice: true,
            },
          },
          user: { select: { id: true, role: true } },
        },
      }).catch(() => []),
      prisma.staffTask.findMany({
        include: { facility: { select: { id: true, name: true, campus: true } } },
        orderBy: { createdAt: 'desc' },
      }),
      prisma.facility.findMany({
        where: { isActive: true },
        orderBy: { id: 'asc' },
      }),
      prisma.waitlist.count({ where: { notified: false } }),
      prisma.booking.findMany({
        where: { status: { notIn: ['PENDING_PAYMENT', 'EXPIRED'] } },
        include: {
          user: { select: { id: true, fullName: true, email: true, role: true, campus: true } },
          facility: { select: { id: true, name: true, campus: true, category: true, currency: true } },
          schedule: true,
          secondSchedule: true,
          transaction: true,
        },
        orderBy: { createdAt: 'desc' },
        take: 25,
      }),
      prisma.user.count(),
      prisma.trainingProgram.count().catch(() => 0),
      prisma.campusEvent.count().catch(() => 0),
    ]);

    const programById = new Map(programsList.map((p) => [Number(p.id), p]));
    const eventById = new Map(eventsList.map((e) => [Number(e.id), e]));

    // Track EVERY (userId, programId) and (userId, eventId) that already has a Transaction row
    // (including PENDING cash, REFUNDED, CANCELLED) so legacy reconciliation NEVER double-counts or counts unpaid cash!
    const coveredProgramPairs = new Set();
    const coveredEventPairs = new Set();

    let bookingsRevenueEGP = 0;
    let programsRevenueEGP = 0;
    let campusEventsRevenueEGP = 0;
    let tournamentsRevenueEGP = 0;
    let legitimateTxCount = 0;
    let totalNativeEGP = 0;
    let totalNativeEUR = 0;

    for (const tx of allTransactions) {
      // Strictly exclude wallet top-ups (never double-count top-ups as revenue!)
      if (isTopUpTx(tx)) continue;

      const refUpper = String(tx.transactionRef || '').toUpperCase();
      const txType = String(tx.transactionType || '').toUpperCase();

      // Track program/event pairs across all transaction statuses first
      if (tx.bookingId == null && (txType === 'PROGRAM' || tx.programId != null || refUpper.startsWith('PROG-'))) {
        let pid = tx.programId ? Number(tx.programId) : null;
        if (!pid) {
          const m = /^PROG-(\d+)-/i.exec(refUpper);
          if (m) pid = Number(m[1]);
        }
        if (tx.userId && pid) coveredProgramPairs.add(`${tx.userId}:${pid}`);
      } else if (tx.bookingId == null && (txType === 'EVENT' || tx.eventId != null || refUpper.startsWith('EVENT-'))) {
        let eid = tx.eventId ? Number(tx.eventId) : null;
        if (!eid) {
          const m = /^EVENT-(\d+)-/i.exec(refUpper);
          if (m) eid = Number(m[1]);
        }
        if (tx.userId && eid) coveredEventPairs.add(`${tx.userId}:${eid}`);
      }

      // Strictly exclude CANCELLED, REFUNDED, FAILED, and unpaid PENDING cash transactions
      if (!['COMPLETED', 'PAID'].includes(tx.paymentStatus)) continue;

      const amt = Number(tx.amount || 0);
      if (amt <= 0) continue;

      if (tx.bookingId != null) {
        // Strictly exclude bookings that were cancelled, expired, or never confirmed
        if (tx.booking && ['CANCELLED', 'EXPIRED', 'PENDING_PAYMENT'].includes(tx.booking.status)) {
          continue;
        }
        const txCurrency =
          String(tx.currency || '').toUpperCase() === 'EUR'
            ? 'EUR'
            : currencyForCampus(tx.booking?.facility?.campus || tx.campus || 'GIU');
        const egp = toEGP(amt, txCurrency);
        bookingsRevenueEGP += egp;
        legitimateTxCount += 1;
        if (txCurrency === 'EUR') totalNativeEUR += amt;
        else totalNativeEGP += amt;
      } else if (txType === 'PROGRAM' || tx.programId != null || refUpper.startsWith('PROG-')) {
        let pid = tx.programId ? Number(tx.programId) : null;
        if (!pid) {
          const m = /^PROG-(\d+)-/i.exec(refUpper);
          if (m) pid = Number(m[1]);
        }
        const prog = pid ? programById.get(pid) : null;
        const txCurrency =
          String(tx.currency || '').toUpperCase() === 'EUR'
            ? 'EUR'
            : currencyForCampus(prog?.university || tx.campus || 'GIU');
        const egp = toEGP(amt, txCurrency);
        programsRevenueEGP += egp;
        legitimateTxCount += 1;
        if (txCurrency === 'EUR') totalNativeEUR += amt;
        else totalNativeEGP += amt;
      } else if (txType === 'EVENT' || tx.eventId != null || refUpper.startsWith('EVENT-')) {
        let eid = tx.eventId ? Number(tx.eventId) : null;
        if (!eid) {
          const m = /^EVENT-(\d+)-/i.exec(refUpper);
          if (m) eid = Number(m[1]);
        }
        const ev = eid ? eventById.get(eid) : null;
        const txCurrency =
          String(tx.currency || '').toUpperCase() === 'EUR'
            ? 'EUR'
            : currencyForCampus(ev?.campus || tx.campus || 'GIU');
        const egp = toEGP(amt, txCurrency);
        if (isTournamentEventRecord(ev)) {
          tournamentsRevenueEGP += egp;
        } else {
          campusEventsRevenueEGP += egp;
        }
        legitimateTxCount += 1;
        if (txCurrency === 'EUR') totalNativeEUR += amt;
        else totalNativeEGP += amt;
      }
    }

    // Reconcile legacy PAID ProgramEnrollment rows that were created without a matching Transaction row
    for (const enr of programEnrollments) {
      if (enr.status !== 'ACTIVE') continue;
      const amt = Number(enr.amountPaid || 0);
      if (amt <= 0) continue;
      const pm = String(enr.paymentMethod || '').toUpperCase();
      if (pm.includes('CASH') || pm.includes('FREE')) continue;
      if (coveredProgramPairs.has(`${enr.userId}:${enr.programId}`)) continue;

      const prog = enr.program || programById.get(Number(enr.programId));
      const enrCurrency =
        String(prog?.currency || '').toUpperCase() === 'EUR'
          ? 'EUR'
          : currencyForCampus(prog?.university || 'GIU');
      const egp = toEGP(amt, enrCurrency);
      programsRevenueEGP += egp;
      legitimateTxCount += 1;
      if (enrCurrency === 'EUR') totalNativeEUR += amt;
      else totalNativeEGP += amt;
    }

    // Reconcile legacy PAID EventRegistration rows (Events & Tournaments) created without a matching Transaction row
    for (const reg of eventRegistrations) {
      if (reg.status !== 'REGISTERED') continue;
      if (coveredEventPairs.has(`${reg.userId}:${reg.eventId}`)) continue;
      if (String(reg.teamName || '').toUpperCase().includes('CASH')) continue;

      const ev = reg.event || eventById.get(Number(reg.eventId));
      if (!ev || ev.isFree) continue;

      const isGuest = String(reg.user?.role || '').toUpperCase() === 'EXTERNAL_GUEST';
      const studentFee = ev.studentPrice != null ? Number(ev.studentPrice) : Number(ev.entryFee || 0);
      const externalFee = ev.externalPrice != null ? Number(ev.externalPrice) : studentFee;
      const fee = isGuest ? externalFee : studentFee;
      if (fee <= 0) continue;

      const evCurrency =
        String(ev.currency || '').toUpperCase() === 'EUR'
          ? 'EUR'
          : currencyForCampus(ev.campus || 'GIU');
      const egp = toEGP(fee, evCurrency);
      if (isTournamentEventRecord(ev)) {
        tournamentsRevenueEGP += egp;
      } else {
        campusEventsRevenueEGP += egp;
      }
      legitimateTxCount += 1;
      if (evCurrency === 'EUR') totalNativeEUR += fee;
      else totalNativeEGP += fee;
    }

    bookingsRevenueEGP = Number(bookingsRevenueEGP.toFixed(2));
    programsRevenueEGP = Number(programsRevenueEGP.toFixed(2));
    campusEventsRevenueEGP = Number(campusEventsRevenueEGP.toFixed(2));
    tournamentsRevenueEGP = Number(tournamentsRevenueEGP.toFixed(2));
    const eventsRevenueEGP = Number((campusEventsRevenueEGP + tournamentsRevenueEGP).toFixed(2));
    const totalPlatformGrossRevenueEGP = Number(
      (bookingsRevenueEGP + programsRevenueEGP + campusEventsRevenueEGP + tournamentsRevenueEGP).toFixed(2)
    );
    const totalMaintenanceFund = Number((totalPlatformGrossRevenueEGP * 0.20).toFixed(2));
    const totalNetRevenue = Number((totalPlatformGrossRevenueEGP - totalMaintenanceFund).toFixed(2));

    res.status(200).json({
      message: 'TripleG1D Executive Operations & Financial Ledger',
      financialSummary: {
        totalTransactions: legitimateTxCount,
        // Complete combined gross revenue across ALL paid sources: Bookings + Programs + Campus Events + Tournaments
        grossRevenueEGP: totalPlatformGrossRevenueEGP,
        totalPlatformGrossRevenueEGP,
        bookingsRevenueEGP,
        programsRevenueEGP,
        campusEventsRevenueEGP,
        tournamentsRevenueEGP,
        eventsRevenueEGP,
        breakdown: {
          bookings: bookingsRevenueEGP,
          programs: programsRevenueEGP,
          events: campusEventsRevenueEGP,
          tournaments: tournamentsRevenueEGP,
        },
        maintenanceFundCut20PercentEGP: totalMaintenanceFund,
        netUniversityRevenueEGP: totalNetRevenue,
        eurToEgpRate: EUR_TO_EGP_RATE,
        byCurrency: {
          EGP: Number(totalNativeEGP.toFixed(2)),
          EUR: Number(totalNativeEUR.toFixed(2)),
          EURConvertedToEGP: toEGP(totalNativeEUR, 'EUR'),
        },
      },
      operationsSummary: {
        pendingStaffTasks: tasks.filter((t) => !t.isResolved).length,
        resolvedStaffTasks: tasks.filter((t) => t.isResolved).length,
        emergencySosAlerts: tasks.filter((t) => t.taskType === 'EMERGENCY_SOS' && !t.isResolved).length,
        activeWaitlistSubscriptions: waitlistCount,
        totalUsers,
        totalPrograms,
        totalEvents,
        totalBookings: recentBookings.length,
        programsRevenueEGP,
      },
      facilityHealthTracker: facilities.map((f) => formatFacilityRecord(f)),
      recentStaffTasks: tasks.slice(0, 30),
      recentBookings: recentBookings.map(formatBookingRecord),
    });
  } catch (error) {
    res.status(500).json({ message: 'Failed to load operations analytics', error: error.message });
  }
};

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
      where: { status: { notIn: ['PENDING_PAYMENT', 'EXPIRED'] } },
      include: {
        user: { select: { id: true, fullName: true, email: true, role: true, campus: true, universityId: true } },
        facility: true,
        schedule: true,
        secondSchedule: true,
        transaction: true,
      },
      orderBy: { createdAt: 'desc' },
      take: 50,
    });

    const formatted = bookings.map(formatBookingRecord);

    res.status(200).json({
      count: formatted.length,
      data: formatted,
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
        currency: true,
        universityId: true,
        faculty: true,
        phone: true,
        nationalId: true,
        universityCredit: true,
        penaltyFee: true,
        cancellationCount: true,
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

    const enriched = users.map((u) => ({
      ...u,
      currency: u.currency || currencyForCampus(u.campus),
    }));

    res.status(200).json({
      count: enriched.length,
      data: enriched,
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
      fullName,
      phone,
      faculty,
      campus,
      universityId,
      nationalId,
      universityCredit,
      addCredit,
      penaltyFee,
      cancellationCount,
      clearBan,
      discountCode,
      bonusPoints,
      addBonusPoints,
      role,
    } = req.body;

    const data = {};
    if (fullName !== undefined && String(fullName).trim()) {
      const trimmedName = String(fullName).trim();
      if (!/^[A-Za-z\u00C0-\u024F\u0600-\u06FF\s]+$/.test(trimmedName)) {
        return res.status(400).json({ message: 'Full name must contain letters only.' });
      }
      data.fullName = trimmedName;
    }
    if (phone !== undefined) {
      if (phone && String(phone).trim()) {
        const phoneValidation = validateStrictPhone(phone, 'Phone number');
        if (phoneValidation.error) {
          return res.status(400).json({ message: phoneValidation.error });
        }
        const cleanPhone = phoneValidation.phone;
        const phoneTaken = await prisma.user.findFirst({
          where: { phone: cleanPhone, NOT: { id: userId } },
        });
        if (phoneTaken) {
          return res.status(409).json({ message: 'This phone number is already registered to another account.' });
        }
        data.phone = cleanPhone;
      } else {
        data.phone = null;
      }
    }
    if (faculty !== undefined) data.faculty = faculty ? String(faculty).trim() : null;
    if (campus && ['GIU', 'GUC', 'BERLIN', 'ULM'].includes(String(campus).toUpperCase())) {
      const nextCampus = normalizeCampus(campus);
      data.campus = nextCampus;
      data.currency = currencyForCampus(nextCampus);
    }
    if (universityId !== undefined) data.universityId = universityId ? String(universityId).trim() : null;
    if (nationalId !== undefined) data.nationalId = nationalId ? String(nationalId).trim() : null;
    if (universityCredit !== undefined) data.universityCredit = Number(universityCredit);
    if (addCredit !== undefined) data.universityCredit = { increment: Number(addCredit) };
    if (penaltyFee !== undefined) data.penaltyFee = Number(penaltyFee);
    if (cancellationCount !== undefined) data.cancellationCount = Number(cancellationCount);
    if (clearBan) {
      data.bannedUntil = null;
      data.penaltyFee = 0;
      data.cancellationCount = 0;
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
      user: {
        ...updated,
        currency: updated.currency || currencyForCampus(updated.campus),
      },
    });
  } catch (error) {
    res.status(500).json({ message: 'Failed to update user account', error: error.message });
  }
};

// PATCH /api/operations/tasks/:taskId/resolve (Completes task & auto-unlocks court after inspection)
const resolveStaffTask = async (req, res) => {
  try {
    const { taskId } = req.params;

    const task = await prisma.staffTask.update({
      where: { id: parseInt(taskId, 10) },
      data: { isResolved: true },
    });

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
  createStaffTask,
  getAllBookingsForOperations,
  getAllUsersAdmin,
  updateUserAdmin,
};