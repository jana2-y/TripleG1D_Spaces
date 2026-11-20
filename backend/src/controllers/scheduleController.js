const prisma = require('../config/db');

// 1. Get schedules for a facility & date (Auto-generates slots for any date within the 30-day / 1-month window for all roles!)
exports.getFacilitySchedules = async (req, res, next) => {
  try {
    const facilityId = parseInt(req.params.facilityId, 10);
    if (isNaN(facilityId)) {
      return res.status(400).json({ error: 'Invalid facilityId' });
    }

    const { date } = req.query;

    // Normalize target date to YYYY-MM-DD UTC midnight (unlocked up to 30 days / 1 month in advance for all roles)
    let targetDateObj;
    if (date) {
      const cleanDateStr = String(date).split('T')[0];
      targetDateObj = new Date(`${cleanDateStr}T00:00:00.000Z`);
    } else {
      const todayStr = new Date().toISOString().split('T')[0];
      targetDateObj = new Date(`${todayStr}T00:00:00.000Z`);
    }

    // Create a 24-hour range around that date to avoid any timezone mismatch
    const startOfDay = new Date(targetDateObj);
    startOfDay.setUTCHours(0, 0, 0, 0);
    const endOfDay = new Date(targetDateObj);
    endOfDay.setUTCHours(23, 59, 59, 999);

    let schedules = await prisma.schedule.findMany({
      where: {
        facilityId,
        date: {
          gte: startOfDay,
          lte: endOfDay,
        },
      },
      orderBy: { startTime: 'asc' },
    });

    // If no slots exist yet for this date, automatically generate the 6 standard campus slots!
    if (schedules.length === 0) {
      const defaultSlots = [
        ['10:00', '11:30'],
        ['12:00', '13:30'],
        ['14:00', '15:30'],
        ['16:00', '17:30'],
        ['18:00', '19:30'],
        ['20:00', '21:30'],
      ];

      for (const [startTime, endTime] of defaultSlots) {
        try {
          await prisma.schedule.create({
            data: {
              facilityId,
              date: startOfDay,
              startTime,
              endTime,
              durationHrs: 1.5,
              isAvailable: true,
            },
          });
        } catch (err) {
          // Ignore duplicate key if concurrent request created it
        }
      }

      schedules = await prisma.schedule.findMany({
        where: {
          facilityId,
          date: {
            gte: startOfDay,
            lte: endOfDay,
          },
        },
        orderBy: { startTime: 'asc' },
      });
    }

    res.status(200).json({
      facilityId,
      date: startOfDay.toISOString().split('T')[0],
      bookingWindowDays: 30,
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
        durationHrs: Number(durationHrs || 1.5),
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