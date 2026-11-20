const prisma = require('../config/db');

// Helper: Check Advance Booking Window — All roles can book up to 30 days (1 full month) in advance
const checkAdvanceBookingWindow = (_role, slotDate) => {
  const todayStart = new Date();
  todayStart.setHours(0, 0, 0, 0);

  const targetDate = new Date(slotDate);
  const diffDays = (targetDate.getTime() - todayStart.getTime()) / (1000 * 60 * 60 * 24);

  // Allow up to 30 days (1 month) in advance for all user roles (with 1-day buffer for timezone offsets)
  if (diffDays > 31) {
    return {
      allowed: false,
      en: 'Bookings can only be made up to 30 days (1 full month) in advance.',
      ar: 'يمكن الحجز قبل ٣٠ يوماً (شهر كامل) كحد أقصى.',
    };
  }

  return { allowed: true };
};

// Helper: Automatically clear expired ban if bannedUntil <= now
const ensureBanStatusCurrent = async (user) => {
  if (!user) return null;
  if (user.bannedUntil && new Date(user.bannedUntil) <= new Date()) {
    return await prisma.user.update({
      where: { id: user.id },
      data: { bannedUntil: null },
    });
  }
  return user;
};

// POST /api/bookings/hold (Step 4A: 5-Minute Temporary Slot Hold while user is on payment screen)
const holdSlotForFiveMinutes = async (req, res) => {
  try {
    const userId = Number(req.user?.id || req.body?.userId);
    const { facilityId, scheduleId } = req.body;

    if (!userId) {
      return res.status(401).json({ message: 'Please sign in to hold a booking slot.' });
    }

    let user = await prisma.user.findUnique({ where: { id: userId } });
    if (!user) {
      return res.status(404).json({ message: 'User account not found.' });
    }

    // Automatically unban if ban has expired
    user = await ensureBanStatusCurrent(user);

    // Check if user is under an active 1-day ban (after 5 cancellations)
    if (user.bannedUntil && new Date(user.bannedUntil) > new Date()) {
      return res.status(403).json({
        message: `Account temporarily suspended from booking until ${new Date(user.bannedUntil).toLocaleString()} (1-day ban after ${user.cancellationCount} cancellations).`,
        messageAr: 'تم إيقاف الحساب مؤقتاً عن الحجز لمدة يوم واحد بعد تجاوز ٥ إلغاءات.',
      });
    }

    const schedule = await prisma.schedule.findUnique({
      where: { id: parseInt(scheduleId, 10) },
      include: { facility: true },
    });

    if (!schedule || !schedule.isAvailable) {
      return res.status(400).json({
        message: 'Selected time slot is unavailable or already held.',
        messageAr: 'الموعد المختار غير متاح حالياً.',
      });
    }

    // Check Dynamic Venue State (Block if Exam Hall, Event, Tournament, or Maintenance)
    if (schedule.facility.venueState !== 'OPEN') {
      return res.status(400).json({
        message: `Facility is currently locked for ${schedule.facility.venueState}. Bookings are disabled.`,
        messageAr: `المرفق مغلق حالياً بسبب: ${schedule.facility.venueState}`,
      });
    }

    // Check 30-Day (1 Month) Advance Booking Window (applies equally to all roles)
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
          facilityId: parseInt(facilityId, 10),
          scheduleId: parseInt(scheduleId, 10),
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
    const userId = Number(req.user?.id || req.body?.userId);
    const { facilityId, scheduleId, bookingId, paymentGateway, discountCode } = req.body;

    if (!userId) {
      return res.status(401).json({ message: 'Please sign in to complete checkout.' });
    }

    let user = await prisma.user.findUnique({ where: { id: userId } });
    if (!user) {
      return res.status(404).json({ message: 'User account not found.' });
    }

    // Automatically unban if ban has expired
    user = await ensureBanStatusCurrent(user);

    if (user.bannedUntil && new Date(user.bannedUntil) > new Date()) {
      return res.status(403).json({
        message: `Booking blocked until ${new Date(user.bannedUntil).toLocaleString()} due to 1-day cancellation ban.`,
        messageAr: 'الحساب موقوف مؤقتاً لمدة يوم واحد بسبب تجاوز حد الإلغاءات.',
      });
    }

    const schedule = await prisma.schedule.findUnique({
      where: { id: parseInt(scheduleId, 10) },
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
    if (user.role === 'STAFF' || user.role === 'COACH' || user.role === 'FACILITY_STAFF') {
      basePrice = Number(schedule.facility.staffPrice);
    }
    if (user.role === 'EXTERNAL_GUEST') basePrice = Number(schedule.facility.guestPrice);

    const startHour = parseInt(schedule.startTime.split(':')[0], 10);
    const isPeakHour = startHour >= 17;
    const peakFee = isPeakHour ? Number(schedule.facility.peakSurcharge) : 0;
    let totalAmount = basePrice + peakFee + Number(user.penaltyFee || 0);

    // Apply 20% Re-engagement / Offer Discount Code if user has one
    const activeDiscountCode = discountCode || user.discountCode;
    if (activeDiscountCode && !isPeakHour) {
      totalAmount = Number((totalAmount * 0.8).toFixed(2));
    }

    // 2. Dual-Route Payment Gateway & 20% Maintenance Fund Split
    let selectedGateway = paymentGateway || 'PAYMOB';
    let maintenanceFundCut = 0;
    let netFacilityRevenue = totalAmount;

    if (user.role !== 'EXTERNAL_GUEST') {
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
          where: { id: parseInt(bookingId, 10) },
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
            facilityId: parseInt(facilityId, 10),
            scheduleId: parseInt(scheduleId, 10),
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

// DELETE /api/bookings/:bookingId/cancel
// Business Rules:
// 1. Ban Rule: Increment cancellationCount by 1. Do NOT ban on 1st, 2nd, 3rd, or 4th cancellation.
//    Only when cancellationCount > 0 && cancellationCount % 5 === 0, set bannedUntil = now + 24 hours (1-day ban).
// 2. 3-Hour Late Cancellation Deduction:
//    - > 3 hours before slot start: 100% refund to user's wallet/credit.
//    - <= 3 hours before slot start: 50% late-cancellation deduction (refund 50%, retain/record 50% penalty in Transaction).
const cancelBooking = async (req, res) => {
  try {
    const reqUserId = req.user?.id ? Number(req.user.id) : null;
    const { bookingId } = req.params;

    const booking = await prisma.booking.findUnique({
      where: { id: parseInt(bookingId, 10) },
      include: { schedule: true, facility: true, transaction: true, user: true },
    });

    if (!booking) {
      return res.status(404).json({ message: 'Booking not found' });
    }

    const userId = reqUserId || booking.userId;
    if (booking.userId !== userId && req.user?.role !== 'ADMIN') {
      return res.status(403).json({ message: 'Booking not found or unauthorized' });
    }

    if (booking.status === 'CANCELLED') {
      return res.status(400).json({ message: 'Booking is already cancelled' });
    }

    const user = booking.user || (await prisma.user.findUnique({ where: { id: booking.userId } }));
    const now = new Date();

    // Compute exact scheduled slot start date & time (schedule.date + schedule.startTime)
    const dateIso = (
      booking.schedule.date instanceof Date
        ? booking.schedule.date.toISOString()
        : String(booking.schedule.date)
    ).slice(0, 10);
    const rawStartTime = String(booking.schedule.startTime || '00:00').trim();
    const formattedStartTime = rawStartTime.length === 5 ? `${rawStartTime}:00` : rawStartTime;
    const slotStartDateTime = new Date(`${dateIso}T${formattedStartTime}`);

    const hoursUntilSlot = (slotStartDateTime.getTime() - now.getTime()) / (1000 * 60 * 60);
    const isLateCancel = hoursUntilSlot <= 3;

    // Determine booking price
    let baseRolePrice = Number(booking.facility?.studentPrice || 0);
    if (user?.role === 'STAFF' || user?.role === 'COACH' || user?.role === 'FACILITY_STAFF') {
      baseRolePrice = Number(booking.facility?.staffPrice || baseRolePrice);
    } else if (user?.role === 'EXTERNAL_GUEST') {
      baseRolePrice = Number(booking.facility?.guestPrice || baseRolePrice);
    }
    const hadTransaction = Boolean(booking.transaction);
    const paidAmount = hadTransaction ? Number(booking.transaction.amount || 0) : baseRolePrice;

    // 3-Hour Deduction Calculation:
    // - More than 3 hours before start -> 100% refund, 0% deduction
    // - Within 3 hours (<= 3h) before start -> 50% deduction, 50% refund
    const deductionAmount = isLateCancel ? Number((paidAmount * 0.5).toFixed(2)) : 0;
    const refundAmount = hadTransaction
      ? (isLateCancel ? Number((paidAmount - deductionAmount).toFixed(2)) : Number(paidAmount.toFixed(2)))
      : 0;

    // Ban Rule: Increment cancellationCount; only ban for 1 day (24h) on every 5th cancellation
    const newCancellationCount = Number(user?.cancellationCount || 0) + 1;
    const triggersOneDayBan = newCancellationCount > 0 && newCancellationCount % 5 === 0;
    const existingActiveBan =
      user?.bannedUntil && new Date(user.bannedUntil) > now ? new Date(user.bannedUntil) : null;
    const banDate = triggersOneDayBan
      ? new Date(Date.now() + 24 * 60 * 60 * 1000) // 1-day ban (24 hours)
      : existingActiveBan;

    // Execute atomic cancellation, slot unlock, wallet refund/deduction, and transaction update
    const updatedUser = await prisma.$transaction(async (tx) => {
      await tx.booking.update({
        where: { id: booking.id },
        data: { status: 'CANCELLED', lockedUntil: null },
      });

      await tx.schedule.update({
        where: { id: booking.scheduleId },
        data: { isAvailable: true },
      });

      if (hadTransaction) {
        if (isLateCancel) {
          // 50% late-cancellation penalty retained in Transaction table
          const maintCut =
            booking.transaction.paymentMethod === 'UNIVERSITY_CREDIT'
              ? 0
              : Number((deductionAmount * 0.2).toFixed(2));
          const netRev = Number((deductionAmount - maintCut).toFixed(2));
          await tx.transaction.update({
            where: { id: booking.transaction.id },
            data: {
              amount: deductionAmount,
              maintenanceFundCut: maintCut,
              netFacilityRevenue: netRev,
              paymentStatus: 'COMPLETED',
            },
          });
        } else {
          // 100% refunded
          await tx.transaction.update({
            where: { id: booking.transaction.id },
            data: {
              amount: 0,
              maintenanceFundCut: 0,
              netFacilityRevenue: 0,
              paymentStatus: 'REFUNDED',
            },
          });
        }
      } else if (isLateCancel && deductionAmount > 0) {
        // Unpaid booking cancelled late -> record 50% penalty transaction
        await tx.transaction.create({
          data: {
            bookingId: booking.id,
            amount: deductionAmount,
            maintenanceFundCut: 0,
            netFacilityRevenue: deductionAmount,
            paymentMethod: user?.role === 'EXTERNAL_GUEST' ? 'PAYMOB' : 'UNIVERSITY_CREDIT',
            paymentStatus: 'COMPLETED',
            transactionRef: `LATE-CANCEL-${booking.id}-${Date.now()}`,
          },
        });
      }

      const currentCredit = Number(user?.universityCredit || 0);
      let nextCredit = currentCredit;
      let nextPenaltyFee = Number(user?.penaltyFee || 0);

      if (hadTransaction && refundAmount > 0) {
        nextCredit = Number((currentCredit + refundAmount).toFixed(2));
      } else if (!hadTransaction && isLateCancel && deductionAmount > 0) {
        if (currentCredit >= deductionAmount) {
          nextCredit = Number((currentCredit - deductionAmount).toFixed(2));
        } else {
          nextPenaltyFee = Number((nextPenaltyFee + deductionAmount).toFixed(2));
        }
      }

      return await tx.user.update({
        where: { id: booking.userId },
        data: {
          universityCredit: nextCredit,
          penaltyFee: nextPenaltyFee,
          cancellationCount: newCancellationCount,
          bannedUntil: banDate,
        },
      });
    });

    // Notify Waitlisted Users (Availability Alerts)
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

    const banNoticeEn = triggersOneDayBan
      ? ` You have reached ${newCancellationCount} cancellations and received a 1-day (24-hour) booking ban.`
      : ` (Cancellations: ${newCancellationCount}/5 before a 1-day ban).`;

    const banNoticeAr = triggersOneDayBan
      ? ` وصلت إلى ${newCancellationCount} إلغاءات وتم إيقاف الحجز لمدة يوم واحد (٢٤ ساعة).`
      : ` (عدد الإلغاءات: ${newCancellationCount}/5).`;

    const message = isLateCancel
      ? `Booking cancelled within 3 hours of start time. A 50% late-cancellation deduction (${deductionAmount.toFixed(2)} EGP) was applied and ${refundAmount.toFixed(2)} EGP was refunded to your wallet.${banNoticeEn}`
      : `Booking cancelled more than 3 hours in advance. 100% refund (${refundAmount.toFixed(2)} EGP) returned to your wallet.${banNoticeEn}`;

    const messageAr = isLateCancel
      ? `تم إلغاء الحجز قبل أقل من ٣ ساعات من الموعد. تم خصم ٥٠٪ (${deductionAmount.toFixed(2)} ج.م) واسترداد ${refundAmount.toFixed(2)} ج.م إلى محفظتك.${banNoticeAr}`
      : `تم إلغاء الحجز قبل أكثر من ٣ ساعات. تم استرداد ١٠٠٪ (${refundAmount.toFixed(2)} ج.م) إلى محفظتك.${banNoticeAr}`;

    res.status(200).json({
      message,
      messageAr,
      isLateCancel,
      hoursUntilSlot: Number(hoursUntilSlot.toFixed(2)),
      refundAmount,
      deductionAmount,
      cancellationCount: newCancellationCount,
      bannedUntil: banDate,
      user: {
        id: updatedUser.id,
        universityCredit: Number(updatedUser.universityCredit),
        penaltyFee: Number(updatedUser.penaltyFee),
        cancellationCount: updatedUser.cancellationCount,
        bannedUntil: updatedUser.bannedUntil,
      },
      waitlistAlertsSent: waitlistUsers.map((w) => w.user.email),
    });
  } catch (error) {
    res.status(500).json({ message: 'Cancellation failed', error: error.message });
  }
};

// GET /api/bookings/my-bookings
const getUserBookings = async (req, res) => {
  try {
    const userId = Number(req.user?.id || req.query?.userId);
    if (!userId) {
      return res.status(200).json({ message: 'No user session', count: 0, data: [] });
    }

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
