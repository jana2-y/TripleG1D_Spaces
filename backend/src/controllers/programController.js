const prisma = require('../config/db');

// Helper: Generate crisp SVG Data URL banners for default seeded programs
const svgBanner = (bg1, bg2, label, subtitle) => {
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="800" height="420" viewBox="0 0 800 420">
    <defs>
      <linearGradient id="g" x1="0%" y1="0%" x2="100%" y2="100%">
        <stop offset="0%" stop-color="${bg1}"/>
        <stop offset="100%" stop-color="${bg2}"/>
      </linearGradient>
    </defs>
    <rect width="800" height="420" fill="url(#g)"/>
    <circle cx="700" cy="80" r="180" fill="rgba(255,255,255,0.08)"/>
    <circle cx="120" cy="360" r="140" fill="rgba(255,255,255,0.06)"/>
    <text x="48" y="290" fill="rgba(255,255,255,0.75)" font-family="Inter, system-ui, sans-serif" font-size="20" font-weight="600" letter-spacing="2">${subtitle}</text>
    <text x="48" y="340" fill="#ffffff" font-family="Inter, system-ui, sans-serif" font-size="38" font-weight="800">${label}</text>
  </svg>`;
  return `data:image/svg+xml;utf8,${encodeURIComponent(svg)}`;
};

const DEFAULT_PROGRAMS = [
  {
    coachId: null,
    coachName: 'Coach Karim Mansour',
    title: 'GIU Pro Padel Clinic & Matchplay',
    description: 'Master glass rebounds, bandeja technique, and tactical court positioning with GIU varsity padel coaches.',
    image: svgBanner('#7a1128', '#3c0814', 'PADEL PRO CLINIC', 'GIU ATHLETICS • COURT 1'),
    category: 'TENNIS_PADEL',
    categoryLabel: 'Tennis & Padel',
    sessions: 8,
    capacity: 16,
    startDate: '2026-11-20',
    endDate: '2026-12-18',
    daysPerWeek: 2,
    daysJson: JSON.stringify(['Mon', 'Wed']),
    startTime: '16:00',
    endTime: '17:30',
    university: 'GIU',
    where: 'COURT',
    whereLabel: 'Court',
    floor: '',
    room: '',
    cost: 450.00,
  },
  {
    coachId: null,
    coachName: 'Coach Tarek El-Sayed',
    title: 'GUC Varsity Football Conditioning Camp',
    description: 'High-intensity tactical drills, sprint mechanics, and 11v11 evening scrimmages under floodlights.',
    image: svgBanner('#1d4d3c', '#0f2920', 'VARSITY FOOTBALL', 'GUC MAIN PITCH • CAIRO'),
    category: 'FOOTBALL',
    categoryLabel: 'Football',
    sessions: 12,
    capacity: 24,
    startDate: '2026-11-22',
    endDate: '2026-12-29',
    daysPerWeek: 3,
    daysJson: JSON.stringify(['Sun', 'Tue', 'Thu']),
    startTime: '18:00',
    endTime: '20:00',
    university: 'GUC',
    where: 'PITCH',
    whereLabel: 'Pitch',
    floor: '',
    room: '',
    cost: 600.00,
  },
  {
    coachId: null,
    coachName: 'Coach Nouran Adel',
    title: 'GIU Strength, Core & Mobility Lab',
    description: 'Guided athletic strength training, injury prevention, and core stability circuits for student athletes.',
    image: svgBanner('#6b2d5c', '#35142d', 'STRENGTH & MOBILITY', 'GIU FITNESS STUDIO • B2'),
    category: 'FITNESS',
    categoryLabel: 'Fitness',
    sessions: 10,
    capacity: 20,
    startDate: '2026-11-23',
    endDate: '2026-12-24',
    daysPerWeek: 2,
    daysJson: JSON.stringify(['Mon', 'Thu']),
    startTime: '14:00',
    endTime: '15:30',
    university: 'GIU',
    where: 'BUILDING',
    whereLabel: 'Building',
    floor: '2',
    room: 'B-204',
    cost: 350.00,
  },
  {
    coachId: null,
    coachName: 'Coach Lukas Weber',
    title: 'Berlin Campus Basketball Skills Academy',
    description: 'Shooting mechanics, pick-and-roll reads, and competitive 5v5 half-court sets at GIU Berlin Innovation Hall.',
    image: svgBanner('#8a3b12', '#471d07', 'BASKETBALL ACADEMY', 'GIU BERLIN • SPORTS HALL'),
    category: 'BASKETBALL',
    categoryLabel: 'Basketball',
    sessions: 6,
    capacity: 18,
    startDate: '2026-11-25',
    endDate: '2026-12-16',
    daysPerWeek: 2,
    daysJson: JSON.stringify(['Wed', 'Fri']),
    startTime: '17:00',
    endTime: '18:30',
    university: 'BERLIN',
    where: 'HALL',
    whereLabel: 'Sports hall',
    floor: '',
    room: '',
    cost: 400.00,
  },
];

const ensureDefaultProgramsSeeded = async () => {
  const count = await prisma.trainingProgram.count();
  if (count === 0) {
    await prisma.trainingProgram.createMany({ data: DEFAULT_PROGRAMS });
  }
};

const formatProgram = (p, currentUserId = null) => {
  let days = [];
  try {
    days = JSON.parse(p.daysJson || '[]');
  } catch {
    days = [];
  }
  const activeEnrollments = (p.enrollments || []).filter((e) => e.status === 'ACTIVE');
  const isEnrolled = currentUserId
    ? activeEnrollments.some((e) => Number(e.userId) === Number(currentUserId))
    : false;

  return {
    id: p.id,
    coachId: p.coachId,
    coachName: p.coachName || p.coach?.fullName || 'Campus Coach',
    title: p.title,
    description: p.description,
    image: p.image || svgBanner('#7a1128', '#3c0814', p.title.slice(0, 20).toUpperCase(), `${p.university} • ${p.categoryLabel}`),
    category: p.category,
    categoryLabel: p.categoryLabel,
    sessions: p.sessions,
    capacity: p.capacity,
    enrolledCount: activeEnrollments.length,
    spotsLeft: Math.max(0, p.capacity - activeEnrollments.length),
    isEnrolled,
    startDate: p.startDate,
    endDate: p.endDate,
    daysPerWeek: p.daysPerWeek,
    days,
    startTime: p.startTime,
    endTime: p.endTime,
    university: p.university,
    where: p.where,
    whereLabel: p.whereLabel,
    floor: p.floor || '',
    room: p.room || '',
    cost: Number(p.cost),
    createdAt: p.createdAt,
    enrolledStudents: activeEnrollments.map((e) => ({
      enrollmentId: e.id,
      userId: e.userId,
      fullName: e.user?.fullName || 'Student',
      email: e.user?.email || '',
      campus: e.user?.campus || p.university,
      enrolledAt: e.enrolledAt,
    })),
  };
};

// GET /api/programs (Public / Student view of all training programs)
const getAllPrograms = async (req, res) => {
  try {
    await ensureDefaultProgramsSeeded();

    const userId = req.user?.id || req.query?.userId;
    const { university, campus, category } = req.query;
    const where = { isActive: true };

    const uniFilter = university || campus;
    if (uniFilter && uniFilter !== 'ALL') {
      where.university = String(uniFilter).toUpperCase();
    }
    if (category && category !== 'ALL') {
      where.category = String(category).toUpperCase();
    }

    const programs = await prisma.trainingProgram.findMany({
      where,
      include: {
        coach: { select: { id: true, fullName: true, email: true } },
        enrollments: {
          include: { user: { select: { id: true, fullName: true, email: true, campus: true } } },
        },
      },
      orderBy: { createdAt: 'desc' },
    });

    const data = programs.map((p) => formatProgram(p, userId));
    res.status(200).json({
      message: 'Training programs fetched successfully',
      count: data.length,
      data,
    });
  } catch (error) {
    res.status(500).json({ message: 'Failed to load training programs', error: error.message });
  }
};

// GET /api/programs/coach (Coach dashboard: programs posted by this coach + seeded campus programs)
const getCoachPrograms = async (req, res) => {
  try {
    await ensureDefaultProgramsSeeded();

    const userId = Number(req.user?.id || req.query?.userId || 0);
    const where = userId
      ? { isActive: true, OR: [{ coachId: userId }, { coachId: null }] }
      : { isActive: true };

    const programs = await prisma.trainingProgram.findMany({
      where,
      include: {
        coach: { select: { id: true, fullName: true, email: true } },
        enrollments: {
          include: { user: { select: { id: true, fullName: true, email: true, campus: true } } },
        },
      },
      orderBy: { createdAt: 'desc' },
    });

    const data = programs.map((p) => formatProgram(p, userId));
    res.status(200).json({
      message: 'Coach programs fetched successfully',
      count: data.length,
      data,
    });
  } catch (error) {
    res.status(500).json({ message: 'Failed to load coach programs', error: error.message });
  }
};

// POST /api/programs (Coach creates a new training program)
const createProgram = async (req, res) => {
  try {
    const userId = req.user?.id ? Number(req.user.id) : (req.body.coachId ? Number(req.body.coachId) : null);
    let coachName = req.body.coachName || 'Campus Coach';

    if (userId) {
      const coachUser = await prisma.user.findUnique({ where: { id: userId } });
      if (coachUser?.fullName) coachName = coachUser.fullName;
    }

    const {
      image,
      title,
      description,
      category = 'OTHER',
      categoryLabel = 'Other',
      sessions = 8,
      capacity = 20,
      startDate,
      endDate,
      daysPerWeek,
      days = [],
      startTime = '16:00',
      endTime = '17:30',
      university = 'GIU',
      where = 'COURT',
      whereLabel = 'Court',
      floor = '',
      room = '',
      cost = 0,
    } = req.body;

    if (!title || !description || !startDate || !endDate) {
      return res.status(400).json({ message: 'Title, description, start date, and end date are required.' });
    }

    const daysArray = Array.isArray(days) ? days : ['Mon', 'Wed'];

    const created = await prisma.trainingProgram.create({
      data: {
        coachId: userId,
        coachName,
        title: String(title).trim(),
        description: String(description).trim(),
        image: image || svgBanner('#7a1128', '#3c0814', String(title).slice(0, 20).toUpperCase(), `${university} • ${categoryLabel}`),
        category: String(category),
        categoryLabel: String(categoryLabel || category),
        sessions: Number(sessions),
        capacity: Number(capacity),
        startDate: String(startDate),
        endDate: String(endDate),
        daysPerWeek: Number(daysPerWeek || daysArray.length || 1),
        daysJson: JSON.stringify(daysArray),
        startTime: String(startTime),
        endTime: String(endTime),
        university: String(university),
        where: String(where),
        whereLabel: String(whereLabel || where),
        floor: floor ? String(floor).trim() : '',
        room: room ? String(room).trim() : '',
        cost: Number(cost),
      },
      include: {
        enrollments: {
          include: { user: { select: { id: true, fullName: true, email: true, campus: true } } },
        },
      },
    });

    res.status(201).json({
      message: 'Training program published successfully!',
      data: formatProgram(created, userId),
    });
  } catch (error) {
    res.status(500).json({ message: 'Failed to create program', error: error.message });
  }
};

// DELETE /api/programs/:programId (Coach or Admin deletes a program)
const deleteProgram = async (req, res) => {
  try {
    const programId = parseInt(req.params.programId, 10);
    await prisma.trainingProgram.delete({ where: { id: programId } });
    res.status(200).json({ message: 'Program deleted successfully.' });
  } catch (error) {
    res.status(500).json({ message: 'Failed to delete program', error: error.message });
  }
};

// POST /api/programs/:programId/enroll (Student enrolls in a training program)
const enrollInProgram = async (req, res) => {
  try {
    const userId = Number(req.user?.id || req.body?.userId);
    const programId = parseInt(req.params.programId, 10);

    if (!userId) {
      return res.status(401).json({ message: 'Please sign in to enroll in a training program.' });
    }

    const [user, program] = await Promise.all([
      prisma.user.findUnique({ where: { id: userId } }),
      prisma.trainingProgram.findUnique({
        where: { id: programId },
        include: { enrollments: { where: { status: 'ACTIVE' } } },
      }),
    ]);

    if (!user) return res.status(404).json({ message: 'User not found.' });
    if (!program || !program.isActive) return res.status(404).json({ message: 'Training program not found.' });

    const existing = await prisma.programEnrollment.findUnique({
      where: { userId_programId: { userId, programId } },
    });

    if (existing && existing.status === 'ACTIVE') {
      return res.status(400).json({ message: 'You are already enrolled in this program.' });
    }

    if (program.enrollments.length >= program.capacity) {
      return res.status(400).json({ message: 'This program has reached full capacity.' });
    }

    const cost = Number(program.cost || 0);
    const isGuest = user.role === 'EXTERNAL_GUEST';
    const paymentMethod = isGuest ? (req.body?.paymentMethod || 'PAYMOB_CARD') : 'UNIVERSITY_CREDIT';

    if (!isGuest && cost > 0 && Number(user.universityCredit) < cost) {
      return res.status(400).json({
        message: `Insufficient University Credit. Required: ${cost.toFixed(2)} EGP, Available: ${Number(user.universityCredit).toFixed(2)} EGP.`,
      });
    }

    const result = await prisma.$transaction(async (tx) => {
      let updatedUser = user;
      if (!isGuest && cost > 0) {
        updatedUser = await tx.user.update({
          where: { id: userId },
          data: {
            universityCredit: { decrement: cost },
            bonusPoints: { increment: 50 },
          },
        });
      } else {
        updatedUser = await tx.user.update({
          where: { id: userId },
          data: { bonusPoints: { increment: 50 } },
        });
      }

      const enrollment = existing
        ? await tx.programEnrollment.update({
            where: { id: existing.id },
            data: { status: 'ACTIVE', paymentMethod, amountPaid: cost, enrolledAt: new Date() },
          })
        : await tx.programEnrollment.create({
            data: {
              userId,
              programId,
              status: 'ACTIVE',
              paymentMethod,
              amountPaid: cost,
            },
          });

      return { enrollment, updatedUser };
    });

    res.status(201).json({
      message: `Enrolled in ${program.title}! +50 reward points earned.`,
      enrollment: result.enrollment,
      user: {
        id: result.updatedUser.id,
        universityCredit: Number(result.updatedUser.universityCredit),
        bonusPoints: result.updatedUser.bonusPoints,
      },
    });
  } catch (error) {
    res.status(500).json({ message: 'Enrollment failed', error: error.message });
  }
};

// DELETE /api/programs/:programId/enroll (Student drops / unenrolls from a program)
const unenrollFromProgram = async (req, res) => {
  try {
    const userId = Number(req.user?.id || req.body?.userId || req.query?.userId);
    const programId = parseInt(req.params.programId, 10);

    const existing = await prisma.programEnrollment.findUnique({
      where: { userId_programId: { userId, programId } },
      include: { program: true },
    });

    if (!existing || existing.status !== 'ACTIVE') {
      return res.status(404).json({ message: 'Active enrollment not found.' });
    }

    const refundAmount = existing.paymentMethod === 'UNIVERSITY_CREDIT' ? Number(existing.amountPaid || 0) : 0;

    const updatedUser = await prisma.$transaction(async (tx) => {
      await tx.programEnrollment.update({
        where: { id: existing.id },
        data: { status: 'CANCELLED' },
      });

      if (refundAmount > 0) {
        return tx.user.update({
          where: { id: userId },
          data: { universityCredit: { increment: refundAmount } },
        });
      }
      return tx.user.findUnique({ where: { id: userId } });
    });

    res.status(200).json({
      message: refundAmount > 0
        ? `Unenrolled from ${existing.program.title}. ${refundAmount.toFixed(2)} EGP refunded to your University Credit.`
        : `Unenrolled from ${existing.program.title}.`,
      user: updatedUser ? { universityCredit: Number(updatedUser.universityCredit) } : null,
    });
  } catch (error) {
    res.status(500).json({ message: 'Failed to unenroll', error: error.message });
  }
};

// GET /api/programs/enrolled (Student's enrolled programs for myprogams.jsx)
const getMyEnrolledPrograms = async (req, res) => {
  try {
    await ensureDefaultProgramsSeeded();
    const userId = Number(req.user?.id || req.query?.userId);
    if (!userId) {
      return res.status(200).json({ count: 0, data: [] });
    }

    const enrollments = await prisma.programEnrollment.findMany({
      where: { userId, status: 'ACTIVE' },
      include: {
        program: {
          include: {
            coach: { select: { id: true, fullName: true, email: true } },
            enrollments: {
              include: { user: { select: { id: true, fullName: true, email: true, campus: true } } },
            },
          },
        },
      },
      orderBy: { enrolledAt: 'desc' },
    });

    const data = enrollments.map((e) => ({
      ...formatProgram(e.program, userId),
      enrollmentId: e.id,
      enrollmentStatus: e.status,
      paymentMethod: e.paymentMethod,
      amountPaid: Number(e.amountPaid),
      enrolledAt: e.enrolledAt,
    }));

    res.status(200).json({
      message: 'Enrolled programs fetched successfully',
      count: data.length,
      data,
    });
  } catch (error) {
    res.status(500).json({ message: 'Failed to fetch enrolled programs', error: error.message });
  }
};

module.exports = {
  getAllPrograms,
  getCoachPrograms,
  createProgram,
  deleteProgram,
  enrollInProgram,
  unenrollFromProgram,
  getMyEnrolledPrograms,
};
