const prisma = require('../config/db');

// Helper: Check Booking Date/Time — Unlimited advance booking for all future dates!
// Only blocks past dates or time slots that have already elapsed.
const checkAdvanceBookingWindow = (_role, slotDate, slotStartTime = null) => {
  const now = new Date();
  const pad = (n) => String(n).padStart(2, '0');
  const todayIso = `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`;

  const dateIso = (
    slotDate instanceof Date ? slotDate.toISOString() : String(slotDate)
  ).slice(0, 10);

  if (dateIso < todayIso) {
    return {
      allowed: false,
      en: 'Cannot book or reschedule to a past date.',
      ar: 'لا يمكن الحجز في تاريخ سابق.',
    };
  }

  if (dateIso === todayIso && slotStartTime) {
    const rawStart = String(slotStartTime).trim();
    const formattedStart = rawStart.length === 5 ? `${rawStart}:00` : rawStart;
    const slotStartDateTime = new Date(`${dateIso}T${formattedStart}`);
    if (!isNaN(slotStartDateTime.getTime()) && slotStartDateTime.getTime() < now.getTime()) {
      return {
        allowed: false,
        en: 'Cannot book or reschedule to a time slot that has already passed today.',
        ar: 'لا يمكن حجز موعد قد مضى وقته اليوم.',
      };
    }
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

// Helper: Compute role-aware slot price
const computeSlotPricing = (facility, user, startTime, discountCode = null) => {
  let basePrice = Number(facility.studentPrice || 0);
  if (user.role === 'STAFF' || user.role === 'COACH' || user.role === 'FACILITY_STAFF') {
    basePrice = Number(facility.staffPrice ?? facility.studentPrice ?? 0);
  } else if (user.role === 'EXTERNAL_GUEST') {
    basePrice = Number(facility.guestPrice ?? facility.externalPrice ?? facility.studentPrice ?? 0);
  }

  const startHour = parseInt(String(startTime || '00:00').split(':')[0], 10);
  const isPeakHour = startHour >= 17;
  const peakFee = isPeakHour ? Number(facility.peakSurcharge || 0) : 0;
  let totalAmount = basePrice + peakFee + Number(user.penaltyFee || 0);

  const activeDiscountCode = discountCode || user.discountCode;
  if (activeDiscountCode && !isPeakHour) {
    totalAmount = Number((totalAmount * 0.8).toFixed(2));
  }

  return {
    basePrice,
    isPeakHour,
    peakFee,
    totalAmount,
  };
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

    // Block only past dates/times (unlimited future dates allowed!)
    const windowCheck = checkAdvanceBookingWindow(user.role, schedule.date, schedule.startTime);
    if (!windowCheck.allowed) {
      return res.status(400).json({ message: windowCheck.en, messageAr: windowCheck.ar });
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
          facilityId: parseInt(facilityId || schedule.facilityId, 10),
          scheduleId: parseInt(scheduleId, 10),
          status: 'PENDING_PAYMENT',
          lockedUntil: fiveMinLock,
        },
      });
    });

    const pricing = computeSlotPricing(schedule.facility, user, schedule.startTime);

    res.status(201).json({
      message: 'Slot held for 5 minutes! Complete payment before lock expires.',
      messageAr: 'تم حجز الموعد مؤقتاً لمدة ٥ دقائق لإتمام الدفع.',
      data: heldBooking,
      pricing,
    });
  } catch (error) {
    res.status(500).json({ message: 'Failed to hold slot', error: error.message });
  }
};

// POST /api/bookings/checkout (Supports direct checkout OR completing a 5-minute held booking)
const createBookingAndCheckout = async (req, res) => {
  try {
    const userId = Number(req.user?.id || req.body?.userId);
    const { facilityId, scheduleId, bookingId, paymentMethod, paymentGateway, cardLast4, discountCode } = req.body;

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

    const windowCheck = checkAdvanceBookingWindow(user.role, schedule.date, schedule.startTime);
    if (!windowCheck.allowed) {
      return res.status(400).json({ message: windowCheck.en, messageAr: windowCheck.ar });
    }

    // 1. Dynamic Tiered Pricing + Peak Hours Check (After 17:00 = Peak Hour)
    const { basePrice, isPeakHour, peakFee, totalAmount } = computeSlotPricing(
      schedule.facility,
      user,
      schedule.startTime,
      discountCode
    );

    // 2. Clean 3-Method Payment Routing: WALLET (UNIVERSITY_CREDIT), VISA CARD (CARD), or CASH
    const rawMethod = String(paymentMethod || paymentGateway || '').toUpperCase().trim();
    const isCashPayment = rawMethod.includes('CASH');
    const isCardPayment =
      rawMethod.includes('CARD') ||
      rawMethod.includes('VISA') ||
      rawMethod.includes('PAYMOB') ||
      rawMethod.includes('STRIPE');

    let selectedGateway = 'UNIVERSITY_CREDIT';
    let txStatus = 'PAID';
    let txDescription = 'Facility Booking (Wallet)';
    let maintenanceFundCut = 0;
    let netFacilityRevenue = totalAmount;

    if (isCashPayment) {
      // 1) CASH (Pay at Venue): Do NOT check or deduct wallet balance; mark transaction PENDING
      selectedGateway = 'CASH';
      txStatus = 'PENDING';
      txDescription = 'Facility Booking (Cash at Venue)';
      if (user.role === 'EXTERNAL_GUEST') {
        maintenanceFundCut = Number((totalAmount * 0.20).toFixed(2));
        netFacilityRevenue = Number((totalAmount - maintenanceFundCut).toFixed(2));
      }
    } else if (isCardPayment) {
      // 2) VISA CARD (CARD): Do NOT check or deduct wallet balance; mark transaction PAID
      selectedGateway = 'CARD';
      txStatus = 'PAID';
      txDescription = cardLast4 ? `Facility Booking (Visa •••• ${String(cardLast4).slice(-4)})` : 'Facility Booking (Visa Card)';
      if (user.role === 'EXTERNAL_GUEST') {
        maintenanceFundCut = Number((totalAmount * 0.20).toFixed(2));
        netFacilityRevenue = Number((totalAmount - maintenanceFundCut).toFixed(2));
      }
    } else {
      // 3) WALLET (UNIVERSITY_CREDIT): Verify balance >= totalAmount, deduct from wallet, mark transaction PAID
      selectedGateway = 'UNIVERSITY_CREDIT';
      txStatus = 'PAID';
      txDescription = 'Facility Booking (Wallet / University Credit)';
      if (Number(user.universityCredit) < totalAmount) {
        return res.status(400).json({
          message: `Insufficient Wallet Balance. Required: ${totalAmount} EGP, Available: ${user.universityCredit} EGP`,
          messageAr: 'رصيد المحفظة غير كافٍ لإتمام الحجز.',
        });
      }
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
            facilityId: parseInt(facilityId || schedule.facilityId, 10),
            scheduleId: parseInt(scheduleId, 10),
            status: 'CONFIRMED',
          },
        });
      }

      // Deduct university credit only if paid with UNIVERSITY_CREDIT; clear penalty fee and update lastBookingAt
      const updatedUser = await tx.user.update({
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
          userId,
          bookingId: bookingRecord.id,
          amount: totalAmount,
          maintenanceFundCut,
          netFacilityRevenue,
          paymentMethod: selectedGateway,
          paymentStatus: txStatus,
          transactionRef: `${selectedGateway}-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
          description: txDescription,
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
      const newHoursPlayed = schedule.facility.hoursPlayed + (schedule.durationHrs || 1.0);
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
        user: {
          id: updatedUser.id,
          universityCredit: Number(updatedUser.universityCredit),
          penaltyFee: Number(updatedUser.penaltyFee),
          discountCode: updatedUser.discountCode,
        },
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
      user: result.user,
      data: result,
    });
  } catch (error) {
    res.status(400).json({ message: 'Booking checkout failed', error: error.message });
  }
};

// PATCH / PUT / POST /api/bookings/:bookingId/reschedule
// Business Rules:
// - Verify ownership (or Admin) & ensure booking is still active/upcoming.
// - Verify target slot is available (or auto-generate if date/startTime passed) and not in the past.
// - Inside a Prisma $transaction: release old Schedule slot (isAvailable: true), lock new Schedule slot (isAvailable: false),
//   and update Booking record's scheduleId.
// - MUST NOT double-charge user, MUST NOT trigger cancellation penalty, and MUST NOT increment cancellationCount.
const rescheduleBooking = async (req, res) => {
  try {
    const reqUserId = req.user?.id ? Number(req.user.id) : (req.body?.userId ? Number(req.body.userId) : null);
    const bookingId = parseInt(req.params.bookingId || req.params.id, 10);

    if (isNaN(bookingId)) {
      return res.status(400).json({ message: 'Invalid booking ID.' });
    }

    const booking = await prisma.booking.findUnique({
      where: { id: bookingId },
      include: { schedule: true, facility: true, transaction: true, user: true },
    });

    if (!booking) {
      return res.status(404).json({ message: 'Booking not found.' });
    }

    const effectiveUserId = reqUserId || booking.userId;
    if (booking.userId !== effectiveUserId && req.user?.role !== 'ADMIN') {
      return res.status(403).json({ message: 'Forbidden: You are not authorized to reschedule this booking.' });
    }

    if (['CANCELLED', 'EXPIRED', 'COMPLETED', 'NO_SHOW'].includes(booking.status)) {
      return res.status(400).json({
        message: `Cannot reschedule a booking with status ${booking.status}.`,
      });
    }

    const { scheduleId, newScheduleId, slotId, date, startTime, endTime, facilityId } = req.body || {};
    const targetScheduleId = Number(scheduleId || newScheduleId || slotId || 0);
    const targetFacilityId = Number(facilityId || booking.facilityId);

    let targetSchedule = null;

    if (targetScheduleId) {
      targetSchedule = await prisma.schedule.findUnique({
        where: { id: targetScheduleId },
        include: { facility: true },
      });
    } else if (date && startTime) {
      const cleanDateStr = String(date).split('T')[0];
      const slotDateObj = new Date(`${cleanDateStr}T00:00:00.000Z`);
      const startOfDay = new Date(slotDateObj);
      startOfDay.setUTCHours(0, 0, 0, 0);
      const endOfDay = new Date(slotDateObj);
      endOfDay.setUTCHours(23, 59, 59, 999);

      targetSchedule = await prisma.schedule.findFirst({
        where: {
          facilityId: targetFacilityId,
          date: { gte: startOfDay, lte: endOfDay },
          startTime: String(startTime).trim(),
        },
        include: { facility: true },
      });

      if (!targetSchedule) {
        // Auto-generate requested 1-hour evening schedule slot on demand
        const defaultEndMap = {
          '17:00': '18:00',
          '18:00': '19:00',
          '19:00': '20:00',
          '20:00': '21:00',
          '21:00': '22:00',
          '22:00': '23:00',
        };
        const resolvedEnd = endTime || defaultEndMap[String(startTime).trim()] || '18:00';
        targetSchedule = await prisma.schedule.create({
          data: {
            facilityId: targetFacilityId,
            date: startOfDay,
            startTime: String(startTime).trim(),
            endTime: String(resolvedEnd).trim(),
            durationHrs: 1.0,
            isAvailable: true,
          },
          include: { facility: true },
        });
      }
    }

    if (!targetSchedule) {
      return res.status(404).json({ message: 'Requested new schedule slot was not found.' });
    }

    if (Number(targetSchedule.id) === Number(booking.scheduleId)) {
      return res.status(400).json({ message: 'Please select a different date or time slot to reschedule.' });
    }

    if (targetSchedule.facility && targetSchedule.facility.venueState !== 'OPEN') {
      return res.status(400).json({
        message: `Facility is currently locked for ${targetSchedule.facility.venueState}.`,
      });
    }

    const windowCheck = checkAdvanceBookingWindow(
      booking.user?.role,
      targetSchedule.date,
      targetSchedule.startTime
    );
    if (!windowCheck.allowed) {
      return res.status(400).json({ message: windowCheck.en, messageAr: windowCheck.ar });
    }

    // Check if the requested new slot is available (and no active booking already occupies it)
    const activeOccupant = await prisma.booking.findFirst({
      where: {
        scheduleId: targetSchedule.id,
        id: { not: booking.id },
        OR: [
          { status: { in: ['CONFIRMED', 'CHECKED_IN'] } },
          { status: 'PENDING_PAYMENT', lockedUntil: { gt: new Date() } },
        ],
      },
    });

    if (!targetSchedule.isAvailable || activeOccupant) {
      return res.status(409).json({
        message: 'Selected time slot is unavailable or already booked.',
        messageAr: 'الموعد المختار غير متاح حالياً.',
      });
    }

    const oldScheduleId = booking.scheduleId;

    const updatedBooking = await prisma.$transaction(async (tx) => {
      // 1. Release old Schedule slot
      await tx.schedule.update({
        where: { id: oldScheduleId },
        data: { isAvailable: true },
      });

      // 2. Lock new Schedule slot
      await tx.schedule.update({
        where: { id: targetSchedule.id },
        data: { isAvailable: false },
      });

      // 3. Update Booking record's scheduleId (and facilityId if applicable), keeping payment/transaction intact
      const savedBooking = await tx.booking.update({
        where: { id: booking.id },
        data: {
          scheduleId: targetSchedule.id,
          facilityId: targetSchedule.facilityId,
          status: 'CONFIRMED',
          lockedUntil: null,
          qrCodeHash: null,
        },
        include: {
          facility: true,
          schedule: true,
          transaction: true,
        },
      });

      return savedBooking;
    });

    // Notify Waitlisted Users on the released old schedule slot
    await prisma.waitlist.updateMany({
      where: { scheduleId: oldScheduleId, notified: false },
      data: { notified: true },
    }).catch(() => { });

    const newDateStr = (
      updatedBooking.schedule.date instanceof Date
        ? updatedBooking.schedule.date.toISOString()
        : String(updatedBooking.schedule.date)
    ).slice(0, 10);

    res.status(200).json({
      message: `Booking rescheduled to ${newDateStr} (${updatedBooking.schedule.startTime} – ${updatedBooking.schedule.endTime}). No additional fee or penalty applied.`,
      messageAr: 'تم تغيير موعد الحجز بنجاح دون أي رسوم إضافية.',
      data: updatedBooking,
      booking: updatedBooking,
    });
  } catch (error) {
    res.status(500).json({ message: 'Failed to reschedule booking', error: error.message });
  }
};

// DELETE /api/bookings/:bookingId/cancel
// Business Rules:
// 1. Ban Rule: Increment cancellationCount by 1. Do NOT ban on 1st, 2nd, 3rd, or 4th cancellation.
//    Only when cancellationCount > 0 && cancellationCount % 5 === 0, set bannedUntil = now + 24 hours (1-day ban).
// 2. Payment-Method-Aware Refund Rule:
//    - If paid by CASH (pay-at-venue / cash on arrival): Do NOT add or refund any money to user's universityCredit/wallet.
//      Mark any pending cash transaction as CANCELLED with 0 EGP refunded, and return a clear message stating no wallet refund applies for cash bookings.
//    - If paid by Wallet / University Credit / Card / Online: Refund paid amount back to user's universityCredit wallet
//      (100% if > 3 hours before start, or 50% if <= 3 hours per the late-cancellation rule) and log the refund Transaction.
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

    // Check payment method from Booking's linked Transaction (or request body)
    const hadTransaction = Boolean(booking.transaction);
    const txPaymentMethod = String(booking.transaction?.paymentMethod || req.body?.paymentMethod || '').toUpperCase().trim();
    const isCashBooking = txPaymentMethod.includes('CASH') || (!hadTransaction && txPaymentMethod === 'CASH');
    const isPaidBooking = hadTransaction && !isCashBooking && booking.transaction.paymentStatus !== 'CANCELLED';

    const paidAmount = isPaidBooking ? Number(booking.transaction.amount || 0) : 0;

    // Refund calculation:
    // - Cash or unpaid bookings -> 0 EGP refunded to wallet
    // - Paid bookings -> 100% if >3 hours before start, 50% if <=3 hours before start
    const deductionAmount = isPaidBooking && isLateCancel ? Number((paidAmount * 0.5).toFixed(2)) : 0;
    const refundAmount = isPaidBooking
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

    // Execute atomic cancellation, slot unlock, wallet refund (only for paid non-cash bookings), and transaction update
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
        if (isCashBooking) {
          // Cash booking: mark pending cash transaction as CANCELLED with 0 EGP refunded
          await tx.transaction.update({
            where: { id: booking.transaction.id },
            data: {
              amount: 0,
              maintenanceFundCut: 0,
              netFacilityRevenue: 0,
              paymentStatus: 'CANCELLED',
            },
          });
        } else if (isLateCancel) {
          // Paid booking cancelled within 3 hours: 50% refunded to wallet, 50% retained in Transaction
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
              paymentStatus: 'REFUNDED',
            },
          });
        } else {
          // Paid booking cancelled >3 hours in advance: 100% refunded to wallet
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
      }

      const currentCredit = Number(user?.universityCredit || 0);
      const nextCredit = !isCashBooking && isPaidBooking && refundAmount > 0
        ? Number((currentCredit + refundAmount).toFixed(2))
        : currentCredit;

      return await tx.user.update({
        where: { id: booking.userId },
        data: {
          universityCredit: nextCredit,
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

    let message;
    let messageAr;

    if (isCashBooking || !isPaidBooking) {
      message = `Booking cancelled. No wallet refund applies for cash bookings (0.00 EGP refunded).${banNoticeEn}`;
      messageAr = `تم إلغاء الحجز. لا ينطبق استرداد المحفظة على حجوزات الدفع النقدي (٠.٠٠ ج.م).${banNoticeAr}`;
    } else if (isLateCancel) {
      message = `Booking cancelled within 3 hours of start time. A 50% late-cancellation deduction (${deductionAmount.toFixed(2)} EGP) was applied and ${refundAmount.toFixed(2)} EGP was refunded to your wallet.${banNoticeEn}`;
      messageAr = `تم إلغاء الحجز قبل أقل من ٣ ساعات من الموعد. تم خصم ٥٠٪ (${deductionAmount.toFixed(2)} ج.م) واسترداد ${refundAmount.toFixed(2)} ج.م إلى محفظتك.${banNoticeAr}`;
    } else {
      message = `Booking cancelled more than 3 hours in advance. 100% refund (${refundAmount.toFixed(2)} EGP) returned to your wallet.${banNoticeEn}`;
      messageAr = `تم إلغاء الحجز قبل أكثر من ٣ ساعات. تم استرداد ١٠٠٪ (${refundAmount.toFixed(2)} ج.م) إلى محفظتك.${banNoticeAr}`;
    }

    res.status(200).json({
      message,
      messageAr,
      isCashBooking,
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
  rescheduleBooking,
  cancelBooking,
  getUserBookings,
};