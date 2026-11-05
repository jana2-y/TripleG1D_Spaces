const prisma = require('../config/db');

// GET /api/schedules/:facilityId?date=2026-06-01
const getFacilitySchedules = async (req, res) => {
  try {
    const { facilityId } = req.params;
    const { date } = req.query;

    if (!date) {
      return res.status(400).json({
        message: 'Date query parameter is required (YYYY-MM-DD)',
        messageAr: 'يرجى تحديد التاريخ (YYYY-MM-DD)',
      });
    }

    const schedules = await prisma.schedule.findMany({
      where: {
        facilityId: parseInt(facilityId),
        date: new Date(date),
      },
      orderBy: { startTime: 'asc' },
    });

    res.status(200).json({
      message: 'Schedules fetched successfully',
      messageAr: 'تم جلب المواعيد بنجاح',
      count: schedules.length,
      data: schedules,
    });
  } catch (error) {
    res.status(500).json({ message: 'Error fetching schedules', error: error.message });
  }
};

// POST /api/schedules/admin/add
const addScheduleSlot = async (req, res) => {
  try {
    const { facilityId, date, startTime, endTime, durationHrs } = req.body;

    const schedule = await prisma.schedule.create({
      data: {
        facilityId: parseInt(facilityId),
        date: new Date(date),
        startTime,
        endTime,
        durationHrs: durationHrs ? parseFloat(durationHrs) : 1.5,
        isAvailable: true,
      },
    });

    res.status(201).json({
      message: 'Time slot created successfully',
      messageAr: 'تم إنشاء الموعد بنجاح',
      schedule,
    });
  } catch (error) {
    res.status(500).json({ message: 'Error creating schedule slot', error: error.message });
  }
};

// POST /api/schedules/admin/tournament-block (Admin Tournament Blocks across multiple slots/dates)
const blockSchedulesForTournament = async (req, res) => {
  try {
    const { facilityId, startDate, endDate, reason = 'UNIVERSITY_TOURNAMENT' } = req.body;

    // 1. Set facility state to TOURNAMENT
    await prisma.facility.update({
      where: { id: parseInt(facilityId) },
      data: { venueState: 'TOURNAMENT' },
    });

    // 2. Lock all schedule slots in that date range
    const blocked = await prisma.schedule.updateMany({
      where: {
        facilityId: parseInt(facilityId),
        date: {
          gte: new Date(startDate),
          lte: new Date(endDate),
        },
      },
      data: {
        isAvailable: false,
        blockReason: reason,
      },
    });

    res.status(200).json({
      message: `Tournament block applied. ${blocked.count} slots locked.`,
      messageAr: `تم إغلاق الملعب للبطولة. تم قفل ${blocked.count} موعد.`,
      blockedCount: blocked.count,
    });
  } catch (error) {
    res.status(500).json({ message: 'Error applying tournament block', error: error.message });
  }
};

// POST /api/schedules/waitlist (Subscribe to Availability Alerts when a booked court opens up)
const joinWaitlist = async (req, res) => {
  try {
    const userId = req.user.id;
    const { scheduleId } = req.body;

    const entry = await prisma.waitlist.create({
      data: {
        userId,
        scheduleId: parseInt(scheduleId),
      },
    });

    res.status(201).json({
      message: 'Added to waitlist! You will be notified immediately if this slot becomes available.',
      messageAr: 'تمت إضافتك لقائمة الانتظار! سيتم إشعارك فوراً في حال توفر هذا الموعد.',
      data: entry,
    });
  } catch (error) {
    res.status(500).json({ message: 'Failed to join waitlist', error: error.message });
  }
};

module.exports = {
  getFacilitySchedules,
  addScheduleSlot,
  blockSchedulesForTournament,
  joinWaitlist,
};