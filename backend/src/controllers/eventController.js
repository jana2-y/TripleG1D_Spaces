const prisma = require('../config/db');

const svgEventBanner = (bg1, bg2, label, subtitle) => {
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="800" height="420" viewBox="0 0 800 420">
    <defs>
      <linearGradient id="g" x1="0%" y1="0%" x2="100%" y2="100%">
        <stop offset="0%" stop-color="${bg1}"/>
        <stop offset="100%" stop-color="${bg2}"/>
      </linearGradient>
    </defs>
    <rect width="800" height="420" fill="url(#g)"/>
    <circle cx="680" cy="90" r="170" fill="rgba(255,255,255,0.08)"/>
    <circle cx="140" cy="350" r="130" fill="rgba(255,255,255,0.06)"/>
    <text x="48" y="290" fill="rgba(255,255,255,0.8)" font-family="Inter, system-ui, sans-serif" font-size="19" font-weight="600" letter-spacing="2">${subtitle}</text>
    <text x="48" y="340" fill="#ffffff" font-family="Inter, system-ui, sans-serif" font-size="36" font-weight="800">${label}</text>
  </svg>`;
  return `data:image/svg+xml;utf8,${encodeURIComponent(svg)}`;
};

const DEFAULT_EVENTS = [
  {
    title: 'GIU Open Padel Championship 2026',
    description: 'Double-elimination collegiate padel championship across GIU Padel Courts. Open to doubles pairs across all faculties with official referees.',
    category: 'TOURNAMENT',
    categoryLabel: 'Tournament',
    campus: 'GIU',
    venue: 'GIU Padel Court 1',
    date: '2026-11-28',
    startTime: '14:00',
    endTime: '19:00',
    capacity: 32,
    entryFee: 100.00,
    prizePool: '10,000 EGP + Championship Cup',
    image: svgEventBanner('#7a1128', '#3e0713', 'PADEL OPEN 2026', 'GIU CAMPUS • TOURNAMENT'),
    organizer: 'GIU Athletics Council',
    status: 'OPEN',
  },
  {
    title: 'GUC vs GIU Inter-Campus Football Derby',
    description: 'Annual 11v11 floodlit varsity showdown between German University in Cairo and German International University.',
    category: 'MATCHDAY',
    categoryLabel: 'Matchday',
    campus: 'GUC',
    venue: 'GUC Main Football Pitch',
    date: '2026-12-04',
    startTime: '17:00',
    endTime: '20:30',
    capacity: 100,
    entryFee: 0.00,
    prizePool: 'Chancellor Varsity Shield',
    image: svgEventBanner('#184e3b', '#0c291f', 'INTER-CAMPUS DERBY', 'GUC MAIN PITCH • MATCHDAY'),
    organizer: 'GUC & GIU Sports Union',
    status: 'OPEN',
  },
  {
    title: 'GIU 3x3 Sunset Basketball Showdown',
    description: 'Fast-paced FIBA 3x3 rules streetball tournament with live DJ, 3-point contest, and instant bracket tracking.',
    category: 'TOURNAMENT',
    categoryLabel: 'Tournament',
    campus: 'GIU',
    venue: 'GIU Main Sports Arena',
    date: '2026-12-11',
    startTime: '16:00',
    endTime: '21:00',
    capacity: 48,
    entryFee: 75.00,
    prizePool: '6,000 EGP + Gold Medals',
    image: svgEventBanner('#8c3d10', '#451d06', '3X3 BASKETBALL', 'GIU ARENA • SHOWDOWN'),
    organizer: 'GIU Student Athletics',
    status: 'OPEN',
  },
  {
    title: 'Berlin Campus Sports Science & Biomechanics Showcase',
    description: 'Interactive workshop and athlete testing showcase covering wearable telemetry, sprint diagnostics, and recovery protocols.',
    category: 'WORKSHOP',
    categoryLabel: 'Workshop',
    campus: 'BERLIN',
    venue: 'Berlin Campus Innovation Hall',
    date: '2026-12-16',
    startTime: '15:00',
    endTime: '18:00',
    capacity: 50,
    entryFee: 0.00,
    prizePool: 'Pro Athlete Assessment + Certificate',
    image: svgEventBanner('#2c3e6b', '#141e36', 'SPORTS TECH LAB', 'GIU BERLIN • INNOVATION HALL'),
    organizer: 'GIU Berlin Innovation Hub',
    status: 'OPEN',
  },
];

const ensureDefaultEventsSeeded = async () => {
  const count = await prisma.campusEvent.count();
  if (count === 0) {
    await prisma.campusEvent.createMany({ data: DEFAULT_EVENTS });
  }
};

const formatEvent = (ev, currentUserId = null) => {
  const activeRegs = (ev.registrations || []).filter((r) => r.status === 'REGISTERED');
  const myReg = currentUserId
    ? activeRegs.find((r) => Number(r.userId) === Number(currentUserId))
    : null;

  return {
    id: ev.id,
    title: ev.title,
    description: ev.description,
    category: ev.category,
    categoryLabel: ev.categoryLabel,
    campus: ev.campus,
    venue: ev.venue,
    date: ev.date,
    endDate: ev.endDate || ev.date,
    startTime: ev.startTime,
    endTime: ev.endTime,
    capacity: ev.capacity,
    registeredCount: activeRegs.length,
    spotsLeft: Math.max(0, ev.capacity - activeRegs.length),
    entryFee: Number(ev.entryFee || 0),
    prizePool: ev.prizePool || '',
    image: ev.image || svgEventBanner('#7a1128', '#3e0713', ev.title.slice(0, 20).toUpperCase(), `${ev.campus} • ${ev.categoryLabel}`),
    organizer: ev.organizer,
    status: ev.status,
    isRegistered: Boolean(myReg),
    teamName: myReg?.teamName || null,
    createdAt: ev.createdAt,
  };
};

// GET /api/events
const getAllEvents = async (req, res) => {
  try {
    await ensureDefaultEventsSeeded();
    const userId = req.user?.id || req.query?.userId;
    const { campus, category } = req.query;

    const where = {};
    if (campus && campus !== 'ALL') {
      where.campus = String(campus).toUpperCase();
    }
    if (category && category !== 'ALL') {
      where.category = String(category).toUpperCase();
    }

    const events = await prisma.campusEvent.findMany({
      where,
      include: {
        registrations: {
          include: { user: { select: { id: true, fullName: true, email: true } } },
        },
      },
      orderBy: { date: 'asc' },
    });

    const data = events.map((ev) => formatEvent(ev, userId));
    res.status(200).json({
      message: 'Campus events fetched successfully',
      count: data.length,
      data,
    });
  } catch (error) {
    res.status(500).json({ message: 'Failed to fetch events', error: error.message });
  }
};

// POST /api/events (Admin / Staff / Coach creates a new event)
const createEvent = async (req, res) => {
  try {
    const {
      title,
      description,
      category = 'TOURNAMENT',
      categoryLabel = 'Tournament',
      campus = 'GIU',
      venue = 'GIU Padel Court 1',
      date,
      endDate,
      startTime = '14:00',
      endTime = '18:00',
      capacity = 32,
      entryFee = 0,
      prizePool = '',
      image,
      organizer = 'GIU Athletics Office',
    } = req.body;

    if (!title || !description || !date) {
      return res.status(400).json({ message: 'Title, description, and event date are required.' });
    }

    const normalizedCampus = ['GIU', 'GUC', 'BERLIN'].includes(String(campus).toUpperCase())
      ? String(campus).toUpperCase()
      : 'GIU';

    const created = await prisma.campusEvent.create({
      data: {
        title: String(title).trim(),
        description: String(description).trim(),
        category: String(category).toUpperCase(),
        categoryLabel: String(categoryLabel || category),
        campus: normalizedCampus,
        venue: String(venue).trim(),
        date: String(date).slice(0, 10),
        endDate: endDate ? String(endDate).slice(0, 10) : String(date).slice(0, 10),
        startTime: String(startTime),
        endTime: String(endTime),
        capacity: Number(capacity || 32),
        entryFee: Number(entryFee || 0),
        prizePool: prizePool ? String(prizePool).trim() : null,
        image: image || svgEventBanner('#7a1128', '#3e0713', String(title).slice(0, 20).toUpperCase(), `${normalizedCampus} • ${categoryLabel}`),
        organizer: String(organizer).trim(),
        status: 'OPEN',
      },
      include: { registrations: true },
    });

    res.status(201).json({
      message: 'Campus event created successfully!',
      data: formatEvent(created, req.user?.id),
    });
  } catch (error) {
    res.status(500).json({ message: 'Failed to create event', error: error.message });
  }
};

// POST /api/events/:eventId/register
const registerForEvent = async (req, res) => {
  try {
    const userId = Number(req.user?.id || req.body?.userId);
    const eventId = parseInt(req.params.eventId, 10);
    const { teamName } = req.body || {};

    if (!userId) {
      return res.status(401).json({ message: 'Please sign in to register for this event.' });
    }

    const [user, event] = await Promise.all([
      prisma.user.findUnique({ where: { id: userId } }),
      prisma.campusEvent.findUnique({
        where: { id: eventId },
        include: { registrations: { where: { status: 'REGISTERED' } } },
      }),
    ]);

    if (!user) return res.status(404).json({ message: 'User not found.' });
    if (!event || event.status !== 'OPEN') {
      return res.status(400).json({ message: 'This event is not open for registration.' });
    }

    const existing = await prisma.eventRegistration.findUnique({
      where: { userId_eventId: { userId, eventId } },
    });

    if (existing && existing.status === 'REGISTERED') {
      return res.status(400).json({ message: 'You are already registered for this event.' });
    }

    if (event.registrations.length >= event.capacity) {
      return res.status(400).json({ message: 'This event has reached full capacity.' });
    }

    const fee = Number(event.entryFee || 0);
    const isGuest = user.role === 'EXTERNAL_GUEST';

    if (!isGuest && fee > 0 && Number(user.universityCredit) < fee) {
      return res.status(400).json({
        message: `Insufficient University Credit for entry fee (${fee.toFixed(2)} EGP). Available: ${Number(user.universityCredit).toFixed(2)} EGP.`,
      });
    }

    const result = await prisma.$transaction(async (tx) => {
      let updatedUser = user;
      if (!isGuest && fee > 0) {
        updatedUser = await tx.user.update({
          where: { id: userId },
          data: {
            universityCredit: { decrement: fee },
            bonusPoints: { increment: 25 },
          },
        });
      } else {
        updatedUser = await tx.user.update({
          where: { id: userId },
          data: { bonusPoints: { increment: 25 } },
        });
      }

      const registration = existing
        ? await tx.eventRegistration.update({
            where: { id: existing.id },
            data: { status: 'REGISTERED', teamName: teamName || null },
          })
        : await tx.eventRegistration.create({
            data: {
              userId,
              eventId,
              teamName: teamName ? String(teamName).trim() : null,
              status: 'REGISTERED',
            },
          });

      return { registration, updatedUser };
    });

    res.status(201).json({
      message: `Registered for ${event.title}! +25 reward points earned.`,
      registration: result.registration,
      user: {
        id: result.updatedUser.id,
        universityCredit: Number(result.updatedUser.universityCredit),
        bonusPoints: result.updatedUser.bonusPoints,
      },
    });
  } catch (error) {
    res.status(500).json({ message: 'Event registration failed', error: error.message });
  }
};

// DELETE /api/events/:eventId/register
const unregisterFromEvent = async (req, res) => {
  try {
    const userId = Number(req.user?.id || req.body?.userId || req.query?.userId);
    const eventId = parseInt(req.params.eventId, 10);

    const existing = await prisma.eventRegistration.findUnique({
      where: { userId_eventId: { userId, eventId } },
      include: { event: true },
    });

    if (!existing || existing.status !== 'REGISTERED') {
      return res.status(404).json({ message: 'Active event registration not found.' });
    }

    const fee = Number(existing.event.entryFee || 0);
    const user = await prisma.user.findUnique({ where: { id: userId } });
    const refund = user && user.role !== 'EXTERNAL_GUEST' ? fee : 0;

    const updatedUser = await prisma.$transaction(async (tx) => {
      await tx.eventRegistration.update({
        where: { id: existing.id },
        data: { status: 'CANCELLED' },
      });
      if (refund > 0) {
        return tx.user.update({
          where: { id: userId },
          data: { universityCredit: { increment: refund } },
        });
      }
      return user;
    });

    res.status(200).json({
      message: refund > 0
        ? `Cancelled registration for ${existing.event.title}. ${refund.toFixed(2)} EGP refunded.`
        : `Cancelled registration for ${existing.event.title}.`,
      user: updatedUser ? { universityCredit: Number(updatedUser.universityCredit) } : null,
    });
  } catch (error) {
    res.status(500).json({ message: 'Failed to cancel registration', error: error.message });
  }
};

// DELETE /api/events/:eventId
const deleteEvent = async (req, res) => {
  try {
    const eventId = parseInt(req.params.eventId, 10);
    await prisma.campusEvent.delete({ where: { id: eventId } });
    res.status(200).json({ message: 'Event deleted successfully.' });
  } catch (error) {
    res.status(500).json({ message: 'Failed to delete event', error: error.message });
  }
};

module.exports = {
  getAllEvents,
  createEvent,
  registerForEvent,
  unregisterFromEvent,
  deleteEvent,
};
