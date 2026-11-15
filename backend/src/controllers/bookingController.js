const prisma = require('../config/db');

// Helper: Check Role-Based Advance Booking Window (Students/Staff = 7 days, Guests = 48 hours)
const checkAdvanceBookingWindow = (role, slotDate) => {
  const now = new Date();
  const targetDate = new Date(slotDate);
  const diffHours = (targetDate - now) / (1000 * 60 * 60);

  if (role === 'EXTERNAL_GUEST' && diffHours > 48) {
    return {
      allowed: false,
      en: 'External guests can only book up to 48 hours in advance.',
      ar: 'يمكن للضيوف الخارجيين الحجز قبل ٤٨ ساعة كحد أقصى.',
    };
  }

  if ((role === 'STUDENT' || role === 'STAFF') && diffHours > 168) {
    return {
      allowed: false,
      en: 'GIU Students and Staff can only book up to 7 days in advance.',
      ar: 'يمكن لطلاب وموظفي الجامعة الحجز قبل ٧ أيام كحد أقصى.',
    };
  }

  return { allowed: true };
};

// POST /api/bookings/hold (Step 4A: 5-Minute Temporary Slot Hold while user is on payment screen)
const holdSlotForFiveMinutes = async (req, res) => {
  try {
    const userId = req.user.id;
    const { facilityId, scheduleId } = req.body;

    const user = await prisma.user.findUnique({ where: { id: userId } });

    // Check if user is under a cancellation/no-show ban
    if (user.bannedUntil && new Date(user.bannedUntil) > new Date()) {
      return res.status(403).json({
        message: `Account temporarily suspended from booking until ${user.bannedUntil.toISOString()} due to late cancellation/no-show.`,
        messageAr: 'تم إيقاف الحساب مؤقتاً عن الحجز بسبب إلغاء متأخر أو عدم حضور.',
      });
    }

    const schedule = await prisma.schedule.findUnique({
      where: { id: parseInt(scheduleId) },
      include: { facility: true },
    });

    if (!schedule || !schedule.isAvailable) {
      return res.status(400).json({
        message: 'Selected time slot is unavailable or already held.',
        messageAr: 'الموعد المختار غير متاح حالياً.',
      });
    }

    // Check Dynamic Venue State (Block if Exam Hall, Tournament, or Maintenance)
    if (schedule.facility.venueState !== 'OPEN') {
      return res.status(400).json({
        message: `Facility is currently locked for ${schedule.facility.venueState}. Sports bookings are disabled.`,
        messageAr: `المرفق مغلق حالياً بسبب: ${schedule.facility.venueState}`,
      });
    }

    // Check 7-Day vs 48-Hour Advance Booking Rule
    const windowCheck = checkAdvanceBookingWindow(user.role, schedule.date);
    if (!windowCheck.allowed) {
      return res.status(403).json({ message: windowCheck.en, messageAr: windowCheck.ar });
    }

    // Lock slot for exactly 5 minutes
    const fiveMinLock = new Date(Date.now() + 5 * 60 * 1000);

    const heldBooking = await prisma.$transaction(async (tx) => {
      await tx.schedule.update({
        where: { id: schedule.id },
        data: { isAvailable: false },
      });

      return tx.booking.create({
        data: {
          userId,
          facilityId: parseInt(facilityId),
          scheduleId: parseInt(scheduleId),
          status: 'PENDING_PAYMENT',
          lockedUntil: fiveMinLock,
        },
      });
    });

    res.status(201).json({
      message: 'Slot held for 5 minutes! Complete payment before lock expires.',
      messageAr: 'تم حجز الموعد مؤقتاً لمدة ٥ دقائق لإتمام الدفع.',
      data: heldBooking,
    });
  } catch (error) {
    res.status(500).json({ message: 'Failed to hold slot', error: error.message });
  }
};

// POST /api/bookings/checkout (Supports direct checkout OR completing a 5-minute held booking)
const createBookingAndCheckout = async (req, res) => {
  try {
    const userId = req.user.id;
    const { facilityId, scheduleId, bookingId, paymentGateway } = req.body;

    const user = await prisma.user.findUnique({ where: { id: userId } });

    if (user.bannedUntil && new Date(user.bannedUntil) > new Date()) {
      return res.status(403).json({
        message: `Booking blocked until ${user.bannedUntil.toISOString()} due to penalty ban.`,
        messageAr: 'الحساب موقوف مؤقتاً بسبب غرامة إلغاء متأخر.',
      });
    }

    const schedule = await prisma.schedule.findUnique({
      where: { id: parseInt(scheduleId) },
      include: { facility: true },
    });

    if (!schedule) {
      return res.status(404).json({ message: 'Schedule not found' });
    }

    if (schedule.facility.venueState !== 'OPEN') {
      return res.status(400).json({
        message: `Facility cannot be booked right now (Current State: ${schedule.facility.venueState})`,
        messageAr: `المرفق غير متاح للحجز حالياً (${schedule.facility.venueState})`,
      });
    }

    const windowCheck = checkAdvanceBookingWindow(user.role, schedule.date);
    if (!windowCheck.allowed) {
      return res.status(403).json({ message: windowCheck.en, messageAr: windowCheck.ar });
    }

    // 1. Dynamic Tiered Pricing + Peak Hours Check (After 17:00 = Peak Hour)
    let basePrice = Number(schedule.facility.studentPrice);
<<<<<<< HEAD
    if (user.role === 'STAFF') basePrice = Number(schedule.facility.staffPrice);
=======
    if (user.role === 'STAFF' || user.role === 'COACH' || user.role === 'FACILITY_STAFF') {
      basePrice = Number(schedule.facility.staffPrice);
    }
>>>>>>> 36186b61aa58e51dbeeb33fc9bfc2f021c2b5190
    if (user.role === 'EXTERNAL_GUEST') basePrice = Number(schedule.facility.guestPrice);

    const startHour = parseInt(schedule.startTime.split(':')[0], 10);
    const isPeakHour = startHour >= 17;
    const peakFee = isPeakHour ? Number(schedule.facility.peakSurcharge) : 0;
    let totalAmount = basePrice + peakFee + Number(user.penaltyFee || 0);

    // Apply 20% Re-engagement Discount Code if user has one
    if (user.discountCode && !isPeakHour) {
      totalAmount = totalAmount * 0.8;
    }

    // 2. Dual-Route Payment Gateway & 20% Maintenance Fund Split
    let selectedGateway = paymentGateway || 'PAYMOB';
    let maintenanceFundCut = 0;
    let netFacilityRevenue = totalAmount;

<<<<<<< HEAD
    if (user.role === 'STUDENT' || user.role === 'STAFF') {
=======
    if (user.role !== 'EXTERNAL_GUEST') {
>>>>>>> 36186b61aa58e51dbeeb33fc9bfc2f021c2b5190
      selectedGateway = 'UNIVERSITY_CREDIT';
      if (Number(user.universityCredit) < totalAmount) {
        return res.status(400).json({
          message: `Insufficient University Credit. Required: ${totalAmount} EGP, Available: ${user.universityCredit} EGP`,
          messageAr: 'رصيد الجامعة غير كافٍ لإتمام الحجز.',
        });
      }
    } else {
      // External Guest -> Route to Online Gateway (Paymob / Stripe) & split 20% to Maintenance Fund
      selectedGateway = paymentGateway === 'STRIPE' ? 'STRIPE' : 'PAYMOB';
      maintenanceFundCut = Number((totalAmount * 0.20).toFixed(2));
      netFacilityRevenue = Number((totalAmount - maintenanceFundCut).toFixed(2));
    }

    // 3. Execute Atomic Transaction
    const result = await prisma.$transaction(async (tx) => {
      let bookingRecord;

      if (bookingId) {
        bookingRecord = await tx.booking.update({
          where: { id: parseInt(bookingId) },
          data: { status: 'CONFIRMED', lockedUntil: null },
        });
      } else {
        if (!schedule.isAvailable) {
          throw new Error('Selected time slot is already booked or unavailable');
        }
        await tx.schedule.update({
          where: { id: schedule.id },
          data: { isAvailable: false },
        });
        bookingRecord = await tx.booking.create({
          data: {
            userId,
            facilityId: parseInt(facilityId),
            scheduleId: parseInt(scheduleId),
            status: 'CONFIRMED',
          },
        });
      }

      // Deduct university credit if internal user, clear penalty fee, and update lastBookingAt
      await tx.user.update({
        where: { id: userId },
        data: {
          ...(selectedGateway === 'UNIVERSITY_CREDIT' && {
            universityCredit: { decrement: totalAmount },
          }),
          penaltyFee: 0,
          discountCode: null,
          lastBookingAt: new Date(),
        },
      });

      // Record Transaction with Revenue Split
      const transaction = await tx.transaction.create({
        data: {
          bookingId: bookingRecord.id,
          amount: totalAmount,
          maintenanceFundCut,
          netFacilityRevenue,
          paymentMethod: selectedGateway,
          paymentStatus: 'COMPLETED',
          transactionRef: `${selectedGateway}-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
        },
      });

      // 4. Auto-generate Ground Staff PREP and CLEAN_UP Tasks
      await tx.staffTask.createMany({
        data: [
          {
            facilityId: schedule.facility.id,
            bookingId: bookingRecord.id,
            taskType: 'PREP',
            description: `Prepare ${schedule.facility.name} before ${schedule.startTime} slot.`,
          },
          {
            facilityId: schedule.facility.id,
            bookingId: bookingRecord.id,
            taskType: 'CLEAN_UP',
            description: `Clean up ${schedule.facility.name} immediately after ${schedule.endTime} slot finishes.`,
          },
        ],
      });

      // 5. Track Hours Played & Trigger 50-Hour Automated Maintenance Lockout
      const newHoursPlayed = schedule.facility.hoursPlayed + schedule.durationHrs;
      const hitMaintenanceLimit = newHoursPlayed >= schedule.facility.maintenanceLimit;

      await tx.facility.update({
        where: { id: schedule.facility.id },
        data: {
          hoursPlayed: newHoursPlayed,
          ...(hitMaintenanceLimit && {
            venueState: 'MAINTENANCE',
            announcement: 'Court automatically locked after reaching 50 play hours for surface & net inspection.',
            announcementAr: 'تم إغلاق الملعب تلقائياً للصيانة الدورية بعد الوصول إلى ٥٠ ساعة لعب.',
          }),
        },
      });

      if (hitMaintenanceLimit) {
        await tx.staffTask.create({
          data: {
            facilityId: schedule.facility.id,
            bookingId: bookingRecord.id,
            taskType: 'MAINTENANCE_INSPECTION',
            description: `URGENT: ${schedule.facility.name} reached ${newHoursPlayed} hours played. Court auto-locked for inspection.`,
          },
        });
      }

      return {
        booking: bookingRecord,
        transaction,
        pricingBreakdown: {
          basePrice,
          isPeakHour,
          peakFee,
          totalAmount,
          gatewayUsed: selectedGateway,
          maintenanceFundCut,
          netFacilityRevenue,
        },
        maintenanceAutoLocked: hitMaintenanceLimit,
      };
    });

    res.status(201).json({
      message: 'Booking confirmed, payment processed, and ground staff tasks scheduled!',
      messageAr: 'تم تأكيد الحجز وإتمام الدفع وجدولة مهام فريق العمل بنجاح!',
      data: result,
    });
  } catch (error) {
    res.status(400).json({ message: 'Booking checkout failed', error: error.message });
  }
};

// POST /api/bookings/:bookingId/cancel (Cancellation Penalties + Waitlist Availability Alerts)
const cancelBooking = async (req, res) => {
  try {
    const userId = req.user.id;
    const { bookingId } = req.params;

    const booking = await prisma.booking.findUnique({
      where: { id: parseInt(bookingId) },
      include: { schedule: true, facility: true },
    });

    if (!booking || booking.userId !== userId) {
      return res.status(404).json({ message: 'Booking not found or unauthorized' });
    }

    if (booking.status === 'CANCELLED') {
      return res.status(400).json({ message: 'Booking is already cancelled' });
    }

    // Check if cancellation is late (< 24 hours before schedule date)
    const now = new Date();
    const slotTime = new Date(booking.schedule.date);
    const hoursUntilSlot = (slotTime - now) / (1000 * 60 * 60);
    const isLateCancel = hoursUntilSlot < 24;

    const penaltyFeeAdded = isLateCancel ? 50.00 : 0.00;
    const banDate = isLateCancel ? new Date(Date.now() + 3 * 24 * 60 * 60 * 1000) : null; // 3-day ban

    // 1. Cancel booking, unlock slot, and apply penalty if late
    await prisma.$transaction([
      prisma.booking.update({
        where: { id: booking.id },
        data: { status: 'CANCELLED' },
      }),
      prisma.schedule.update({
        where: { id: booking.scheduleId },
        data: { isAvailable: true },
      }),
      ...(isLateCancel
        ? [
            prisma.user.update({
              where: { id: userId },
              data: {
                penaltyFee: { increment: penaltyFeeAdded },
                bannedUntil: banDate,
              },
            }),
          ]
        : []),
    ]);

    // 2. Notify Waitlisted Users (Availability Alerts)
    const waitlistUsers = await prisma.waitlist.findMany({
      where: { scheduleId: booking.scheduleId, notified: false },
      include: { user: true },
    });

    if (waitlistUsers.length > 0) {
      await prisma.waitlist.updateMany({
        where: { scheduleId: booking.scheduleId },
        data: { notified: true },
      });
    }

    res.status(200).json({
      message: isLateCancel
        ? 'Booking cancelled late (<24h). A 50 EGP penalty fee and 3-day booking ban have been applied.'
        : 'Booking cancelled successfully without penalty.',
      messageAr: isLateCancel
        ? 'تم إلغاء الحجز متأخراً (أقل من ٢٤ ساعة). تم تطبيق غرامة ٥٠ جنيهاً وإيقاف الحجز لمدة ٣ أيام.'
        : 'تم إلغاء الحجز بنجاح بدون غرامة.',
      waitlistAlertsSent: waitlistUsers.map((w) => w.user.email),
    });
  } catch (error) {
    res.status(500).json({ message: 'Cancellation failed', error: error.message });
  }
};

// GET /api/bookings/my-bookings
const getUserBookings = async (req, res) => {
  try {
    const userId = req.user.id;

    const bookings = await prisma.booking.findMany({
      where: { userId },
      include: {
        facility: true,
        schedule: true,
        transaction: true,
      },
      orderBy: { createdAt: 'desc' },
    });

    res.status(200).json({
      message: 'User bookings fetched successfully',
      messageAr: 'تم جلب حجوزاتك بنجاح',
      count: bookings.length,
      data: bookings,
    });
  } catch (error) {
    res.status(500).json({ message: 'Error fetching bookings', error: error.message });
  }
};

module.exports = {
  holdSlotForFiveMinutes,
  createBookingAndCheckout,
  cancelBooking,
  getUserBookings,
};