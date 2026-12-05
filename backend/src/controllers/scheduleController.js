const prisma = require('../config/db');

// Canonical 6 hourly evening slots: 5:00 PM (17:00) to 11:00 PM (23:00), 1 hour each
const HOURLY_SLOTS = [
  ['17:00', '18:00'],
  ['18:00', '19:00'],
  ['19:00', '20:00'],
  ['20:00', '21:00'],
  ['21:00', '22:00'],
  ['22:00', '23:00'],
];
const VALID_START_TIMES = new Set(HOURLY_SLOTS.map(([s]) => s));
const END_TIME_BY_START = Object.fromEntries(HOURLY_SLOTS);

// 1. Get schedules for a facility & date (Auto-generates the 6 hourly 5:00 PM – 11:00 PM slots for ANY future date!)
exports.getFacilitySchedules = async (req, res, next) => {
  try {
    const facilityId = parseInt(req.params.facilityId, 10);
    if (isNaN(facilityId)) {
      return res.status(400).json({ error: 'Invalid facilityId' });
    }

    const { date } = req.query;

    // Normalize target date to YYYY-MM-DD (no 30-day limit — any future date is supported)
    const now = new Date();
    const pad = (n) => String(n).padStart(2, '0');
    const todayStr = `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`;

    let cleanDateStr;
    if (date) {
      cleanDateStr = String(date).split('T')[0];
    } else {
      cleanDateStr = todayStr;
    }
    const targetDateObj = new Date(`${cleanDateStr}T00:00:00.000Z`);

    // Create a 24-hour range around that date to avoid any timezone mismatch
    const startOfDay = new Date(targetDateObj);
    startOfDay.setUTCHours(0, 0, 0, 0);
    const endOfDay = new Date(targetDateObj);
    endOfDay.setUTCHours(23, 59, 59, 999);

    let existingSchedules = await prisma.schedule.findMany({
      where: {
        facilityId,
        date: {
          gte: startOfDay,
          lte: endOfDay,
        },
      },
      include: {
        bookings: {
          select: { id: true, status: true },
        },
      },
      orderBy: { startTime: 'asc' },
    });

    const isPastDate = cleanDateStr < todayStr;

    // Clean up unbooked legacy non-hourly slots and normalize any existing 17:00-22:00 slots to 1-hour endTime
    const unbookedLegacyIds = [];
    for (const s of existingSchedules) {
      const expectedEnd = END_TIME_BY_START[s.startTime];
      if (!expectedEnd) {
        // Legacy slot outside 17:00..22:00 (e.g. 10:00, 12:00, 14:00, 16:00)
        if (!s.bookings || s.bookings.length === 0) {
          unbookedLegacyIds.push(s.id);
        }
      } else if (s.endTime !== expectedEnd || Number(s.durationHrs) !== 1.0) {
        // Existing slot at 18:00 or 20:00 with legacy 1.5h endTime -> normalize to 1-hour slot
        await prisma.schedule.update({
          where: { id: s.id },
          data: {
            endTime: expectedEnd,
            durationHrs: 1.0,
          },
        }).catch(() => { });
      }
    }

    if (unbookedLegacyIds.length > 0) {
      await prisma.schedule.deleteMany({
        where: { id: { in: unbookedLegacyIds } },
      }).catch(() => { });
    }

    // Ensure all 6 hourly slots (17:00-18:00 ... 22:00-23:00) exist for today or any future date
    if (!isPastDate) {
      const presentStarts = new Set(
        existingSchedules
          .filter((s) => VALID_START_TIMES.has(s.startTime))
          .map((s) => s.startTime)
      );

      for (const [startTime, endTime] of HOURLY_SLOTS) {
        if (!presentStarts.has(startTime)) {
          try {
            await prisma.schedule.create({
              data: {
                facilityId,
                date: startOfDay,
                startTime,
                endTime,
                durationHrs: 1.0,
                isAvailable: true,
              },
            });
          } catch {
            // Ignore duplicate key if concurrent request created it
          }
        }
      }
    }

    // Re-fetch ONLY the 6 hourly evening slots (17:00 - 23:00)
    let schedules = await prisma.schedule.findMany({
      where: {
        facilityId,
        date: {
          gte: startOfDay,
          lte: endOfDay,
        },
        startTime: {
          in: Array.from(VALID_START_TIMES),
        },
      },
      orderBy: { startTime: 'asc' },
    });

    // Block past dates or elapsed time slots on today's date
    if (isPastDate) {
      schedules = schedules.map((s) => ({
        ...s,
        isAvailable: false,
        blockReason: s.blockReason || 'Past date',
      }));
    } else if (cleanDateStr === todayStr) {
      schedules = schedules.map((s) => {
        const slotStart = new Date(`${todayStr}T${s.startTime}:00`);
        if (!isNaN(slotStart.getTime()) && slotStart.getTime() < now.getTime()) {
          return {
            ...s,
            isAvailable: false,
            blockReason: s.blockReason || 'Passed',
          };
        }
        return s;
      });
    }

    res.status(200).json({
      facilityId,
      date: cleanDateStr,
      bookingWindowDays: null,
      unlimitedAdvanceBooking: true,
      totalSlots: schedules.length,
      schedules,
    });
  } catch (error) {
    next(error);
  }
};

// 2. Admin: Add a custom schedule slot
exports.addScheduleSlot = async (req, res, next) => {
  try {
    const { facilityId, date, startTime, endTime, durationHrs } = req.body;
    const cleanDateStr = String(date).split('T')[0];

    const slot = await prisma.schedule.create({
      data: {
        facilityId: Number(facilityId),
        date: new Date(`${cleanDateStr}T00:00:00.000Z`),
        startTime,
        endTime,
        durationHrs: Number(durationHrs || 1.0),
        isAvailable: true,
      },
    });

    res.status(201).json({ message: 'Schedule slot created', slot });
  } catch (error) {
    next(error);
  }
};

// 3. Admin: Block schedules across a date range for a tournament
exports.blockSchedulesForTournament = async (req, res, next) => {
  try {
    const { facilityId, startDate, endDate, blockReason } = req.body;
    const facId = Number(facilityId);

    const start = new Date(`${String(startDate).split('T')[0]}T00:00:00.000Z`);
    const end = new Date(`${String(endDate).split('T')[0]}T23:59:59.999Z`);

    await prisma.facility.update({
      where: { id: facId },
      data: {
        venueState: 'TOURNAMENT',
        announcement: blockReason || 'Blocked for University Tournament',
      },
    });

    const updated = await prisma.schedule.updateMany({
      where: {
        facilityId: facId,
        date: { gte: start, lte: end },
      },
      data: {
        isAvailable: false,
        blockReason: blockReason || 'Tournament Block',
      },
    });

    res.status(200).json({
      message: 'Facility switched to TOURNAMENT mode and schedules locked.',
      slotsBlocked: updated.count,
    });
  } catch (error) {
    next(error);
  }
};

// 4. Join Waitlist for an unavailable slot
exports.joinWaitlist = async (req, res, next) => {
  try {
    const userId = Number(req.body.userId || req.user?.id);
    const scheduleId = Number(req.body.scheduleId);

    const entry = await prisma.waitlist.create({
      data: {
        userId,
        scheduleId,
        notified: false,
      },
    });

    res.status(201).json({
      message: 'Added to waitlist. You will be notified immediately if this slot is cancelled.',
      waitlistEntry: entry,
    });
  } catch (error) {
    next(error);
  }
};