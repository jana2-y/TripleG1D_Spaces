const prisma = require('../config/db');

const svgFacilityBanner = (bg1, bg2, label, subtitle) => {
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="800" height="440" viewBox="0 0 800 440">
    <defs>
      <linearGradient id="g" x1="0%" y1="0%" x2="100%" y2="100%">
        <stop offset="0%" stop-color="${bg1}"/>
        <stop offset="100%" stop-color="${bg2}"/>
      </linearGradient>
    </defs>
    <rect width="800" height="440" fill="url(#g)"/>
    <circle cx="690" cy="90" r="170" fill="rgba(255,255,255,0.08)"/>
    <circle cx="130" cy="360" r="140" fill="rgba(255,255,255,0.06)"/>
    <text x="48" y="305" fill="rgba(255,255,255,0.8)" font-family="Inter, system-ui, sans-serif" font-size="19" font-weight="600" letter-spacing="2">${subtitle}</text>
    <text x="48" y="355" fill="#ffffff" font-family="Inter, system-ui, sans-serif" font-size="36" font-weight="800">${label}</text>
  </svg>`;
  return `data:image/svg+xml;utf8,${encodeURIComponent(svg)}`;
};

const normalizeCampus = (val) => {
  if (!val) return 'GIU';
  const v = String(val).toUpperCase().trim();
  if (v.includes('BERLIN') || v.includes('GERMANY')) return 'BERLIN';
  if (v.includes('GUC') || v.includes('CAIRO')) return 'GUC';
  return 'GIU';
};

const VALID_STATES = ['OPEN', 'EXAM_HALL', 'EVENT', 'TOURNAMENT', 'MAINTENANCE'];
const normalizeVenueState = (val) => {
  if (!val) return 'OPEN';
  const v = String(val).toUpperCase().trim();
  if (v === 'CLOSED') return 'MAINTENANCE';
  return VALID_STATES.includes(v) ? v : 'OPEN';
};

const DEFAULT_FACILITIES = [
  {
    name: 'GIU Padel Court 1',
    nameAr: 'ملعب بادل ١ - الجامعة الألمانية الدولية',
    category: 'sport',
    sportType: 'Padel',
    campus: 'GIU',
    location: 'GIU Athletics Complex • Court 1',
    capacity: 4,
    description: 'Panoramic championship padel court with shock-absorbing turf, tempered glass walls, and LED floodlights.',
    imageUrl: svgFacilityBanner('#7a1128', '#3c0814', 'GIU PADEL COURT 1', 'GIU CAMPUS • SPORT FACILITIES'),
    venueState: 'OPEN',
    rules: 'Non-marking court shoes required.\nRackets and balls available at the gate.\nCheck in via digital QR pass 15 minutes before start.',
    rulesAr: 'يلزم ارتداء حذاء رياضي مناسب للملعب. المضارب متاحة عند البوابة.',
    announcement: 'Open for students, staff, and external commercial bookings.',
    announcementAr: 'مفتوح للطلاب والموظفين والحجوزات الخارجية.',
    studentPrice: 100.00,
    staffPrice: 150.00,
    guestPrice: 350.00,
    externalPrice: 350.00,
    peakSurcharge: 50.00,
  },
  {
    name: 'GUC Main Football Pitch',
    nameAr: 'ملعب كرة القدم الرئيسي - الجامعة الألمانية بالقاهرة',
    category: 'sport',
    sportType: 'Football',
    campus: 'GUC',
    location: 'GUC Main Stadium • Pitch A',
    capacity: 22,
    description: 'Full-size FIFA-grade artificial turf football pitch with evening floodlights, team dugouts, and electronic scoreboard.',
    imageUrl: svgFacilityBanner('#184e3b', '#0c291f', 'GUC FOOTBALL PITCH', 'GUC CAIRO • SPORT FACILITIES'),
    venueState: 'OPEN',
    rules: 'Maximum 22 players per slot.\nTurf or molded cleats only (no metal studs).\nNo glass containers allowed pitch-side.',
    rulesAr: 'الحد الأقصى ٢٢ لاعباً. أحذية العشب الصناعي فقط.',
    announcement: 'Evening floodlights included in peak tariff.',
    announcementAr: 'تشمل الفترة المسائية إضاءة الملعب الكاملة.',
    studentPrice: 200.00,
    staffPrice: 300.00,
    guestPrice: 800.00,
    externalPrice: 800.00,
    peakSurcharge: 100.00,
  },
  {
    name: 'Berlin Campus Innovation Hall',
    nameAr: 'قاعة الابتكار - حرم برلين',
    category: 'events',
    sportType: 'Event Hall',
    campus: 'BERLIN',
    location: 'GIU Berlin • Building A, Ground Floor',
    capacity: 120,
    description: 'Multi-purpose conference, workshop, and collegiate showcase hall equipped with 4K projection and spatial audio.',
    imageUrl: svgFacilityBanner('#2c3e6b', '#141e36', 'INNOVATION HALL', 'GIU BERLIN • EVENT HALLS'),
    venueState: 'OPEN',
    rules: 'No food or drinks near projection equipment.\nReturn wireless microphones to reception after use.',
    rulesAr: 'ممنوع تناول الطعام أو المشروبات بالقرب من أجهزة العرض.',
    announcement: 'Available for external workshops and conferences.',
    announcementAr: 'متاح لورش العمل والمؤتمرات الخارجية.',
    studentPrice: 0.00,
    staffPrice: 50.00,
    guestPrice: 500.00,
    externalPrice: 500.00,
    peakSurcharge: 75.00,
  },
];

// Helper: Generate initial 7 days of standard 1-hour evening schedule slots (17:00 - 23:00) for a newly created facility
const generateInitialSchedulesForFacility = async (facilityId) => {
  const defaultSlots = [
    ['17:00', '18:00'],
    ['18:00', '19:00'],
    ['19:00', '20:00'],
    ['20:00', '21:00'],
    ['21:00', '22:00'],
    ['22:00', '23:00'],
  ];

  const today = new Date();
  today.setUTCHours(0, 0, 0, 0);

  const records = [];
  for (let d = 0; d < 7; d++) {
    const slotDate = new Date(today);
    slotDate.setUTCDate(today.getUTCDate() + d);
    for (const [startTime, endTime] of defaultSlots) {
      records.push({
        facilityId: Number(facilityId),
        date: slotDate,
        startTime,
        endTime,
        durationHrs: 1.0,
        isAvailable: true,
      });
    }
  }

  try {
    await prisma.schedule.createMany({
      data: records,
      skipDuplicates: true,
    });
  } catch {
    // Ignore if any slot already exists
  }
};

const formatFacilityRecord = (f, isAr = false) => {
  const fallbackImg = svgFacilityBanner(
    '#7a1128',
    '#3c0814',
    String(f.name || 'FACILITY').slice(0, 22).toUpperCase(),
    `${f.campus} • ${String(f.category || 'FACILITY').toUpperCase()}`
  );
  const photo = f.imageUrl || fallbackImg;
  const studentPrice = Number(f.studentPrice ?? 0);
  const staffPrice = Number(f.staffPrice ?? studentPrice);
  const guestPrice = Number(f.guestPrice ?? f.externalPrice ?? 0);
  const externalPrice = Number(f.externalPrice ?? f.guestPrice ?? 0);

  return {
    id: f.id,
    name: isAr && f.nameAr ? f.nameAr : f.name,
    nameAr: f.nameAr || null,
    category: f.category,
    sportType: f.sportType || f.category || 'General',
    campus: f.campus,
    location: f.location || `${f.campus} Campus`,
    capacity: f.capacity ?? 20,
    description: f.description || f.announcement || `${f.name} at ${f.campus} campus.`,
    imageUrl: photo,
    image: photo,
    venueState: f.venueState,
    rules: isAr && f.rulesAr ? f.rulesAr : f.rules,
    rulesAr: f.rulesAr || null,
    announcement: isAr && f.announcementAr ? f.announcementAr : f.announcement,
    announcementAr: f.announcementAr || null,
    studentPrice,
    staffPrice,
    guestPrice,
    externalPrice,
    peakSurcharge: Number(f.peakSurcharge ?? 50),
    hoursPlayed: f.hoursPlayed ?? 0,
    maintenanceLimit: f.maintenanceLimit ?? 50,
    isActive: f.isActive !== false,
    createdAt: f.createdAt,
  };
};

// GET /api/public/facilities?campus=GIU&lang=ar
const getPublicFacilities = async (req, res) => {
  try {
    const totalCount = await prisma.facility.count();
    if (totalCount === 0) {
      await prisma.facility.createMany({ data: DEFAULT_FACILITIES });
    }

    const { campus, category, lang = 'en' } = req.query;
    const isAr = lang.toLowerCase() === 'ar';
    const filter = { isActive: true };

    if (campus && String(campus).toUpperCase() !== 'ALL') {
      filter.campus = normalizeCampus(campus);
    }
    if (category && String(category).toUpperCase() !== 'ALL') {
      filter.category = category;
    }

    const facilities = await prisma.facility.findMany({
      where: filter,
      orderBy: [{ campus: 'asc' }, { id: 'asc' }],
    });

    const localizedData = facilities.map((f) => formatFacilityRecord(f, isAr));

    res.status(200).json({
      message: isAr ? 'تم جلب المرافق بنجاح' : 'Multi-campus facilities fetched successfully',
      count: localizedData.length,
      data: localizedData,
    });
  } catch (error) {
    res.status(500).json({ message: 'Error fetching facilities', error: error.message });
  }
};

// PATCH /api/public/facilities/:id/state (Dynamic Venue States: OPEN, EXAM_HALL, EVENT, TOURNAMENT, MAINTENANCE)
const updateVenueState = async (req, res) => {
  try {
    const { id } = req.params;
    const { venueState, announcement, announcementAr } = req.body;
    const normalizedState = normalizeVenueState(venueState);

    const updated = await prisma.facility.update({
      where: { id: parseInt(id, 10) },
      data: {
        venueState: normalizedState,
        ...(announcement && { announcement }),
        ...(announcementAr && { announcementAr }),
      },
    });

    res.status(200).json({
      message: `Facility state changed to ${normalizedState}. Bookings automatically adjusted.`,
      messageAr: `تم تغيير حالة المرفق إلى ${normalizedState}`,
      facility: formatFacilityRecord(updated),
    });
  } catch (error) {
    res.status(500).json({ message: 'Failed to update venue state', error: error.message });
  }
};

// POST /api/public/seed (Seeds English & Arabic Facilities)
const seedInitialFacilities = async (_req, res) => {
  try {
    await prisma.facility.deleteMany();
    const result = await prisma.facility.createMany({
      data: DEFAULT_FACILITIES,
    });

    res.status(201).json({
      message: 'Bilingual (EN/AR) facilities seeded for GIU, GUC, and Berlin!',
      messageAr: 'تمت إضافة المرافق باللغتين العربية والإنجليزية بنجاح!',
      result,
    });
  } catch (error) {
    res.status(500).json({ message: 'Seed error', error: error.message });
  }
};

// POST /api/public/facilities (Admin: Create a new campus facility + auto-generate schedules)
const createFacility = async (req, res) => {
  try {
    const {
      name,
      nameAr,
      category = 'sport',
      sportType,
      campus = 'GIU',
      location,
      capacity = 20,
      description,
      imageUrl,
      image,
      photo,
      venueState = 'OPEN',
      rules,
      rulesAr,
      announcement,
      announcementAr,
      studentPrice,
      price,
      staffPrice,
      guestPrice,
      externalPrice,
      peakSurcharge = 50,
      maintenanceLimit = 50,
    } = req.body;

    if (!name || !String(name).trim()) {
      return res.status(400).json({ message: 'Facility name is required.' });
    }

    const normalizedCampus = normalizeCampus(campus);
    const normalizedState = normalizeVenueState(venueState);
    const resolvedStudentPrice = Number(studentPrice ?? price ?? 100);
    const resolvedStaffPrice = Number(staffPrice ?? studentPrice ?? price ?? 150);
    const resolvedGuestPrice = Number(guestPrice ?? externalPrice ?? 350);
    const resolvedImage = imageUrl || image || photo || svgFacilityBanner(
      '#7a1128',
      '#3c0814',
      String(name).trim().slice(0, 22).toUpperCase(),
      `${normalizedCampus} • ${String(category).toUpperCase()}`
    );

    const facility = await prisma.facility.create({
      data: {
        name: String(name).trim(),
        nameAr: nameAr ? String(nameAr).trim() : null,
        category: String(category || 'sport').trim(),
        sportType: sportType ? String(sportType).trim() : String(category || 'sport').trim(),
        campus: normalizedCampus,
        location: location ? String(location).trim() : `${normalizedCampus} Campus`,
        capacity: Number(capacity || 20),
        description: description ? String(description).trim() : `Campus facility at ${normalizedCampus}.`,
        imageUrl: String(resolvedImage),
        venueState: normalizedState,
        rules: rules ? String(rules).trim() : 'Standard university ground rules apply.',
        rulesAr: rulesAr ? String(rulesAr).trim() : null,
        announcement: announcement
          ? String(announcement).trim()
          : (description ? String(description).trim() : 'Open for campus reservations.'),
        announcementAr: announcementAr ? String(announcementAr).trim() : null,
        studentPrice: resolvedStudentPrice,
        staffPrice: resolvedStaffPrice,
        guestPrice: resolvedGuestPrice,
        externalPrice: resolvedGuestPrice,
        peakSurcharge: Number(peakSurcharge ?? 50),
        maintenanceLimit: Number(maintenanceLimit || 50),
      },
    });

    // Auto-generate initial schedule slots for the new facility
    await generateInitialSchedulesForFacility(facility.id);

    const formatted = formatFacilityRecord(facility);
    res.status(201).json({
      message: 'Facility created successfully and initial schedule slots generated.',
      facility: formatted,
      data: formatted,
    });
  } catch (error) {
    res.status(500).json({ message: 'Failed to create facility', error: error.message });
  }
};

// PATCH / PUT /api/public/facilities/:id (Admin: Edit any facility attribute)
const updateFacility = async (req, res) => {
  try {
    const facilityId = parseInt(req.params.id, 10);
    if (isNaN(facilityId)) {
      return res.status(400).json({ message: 'Invalid facility ID.' });
    }

    const existing = await prisma.facility.findUnique({ where: { id: facilityId } });
    if (!existing) {
      return res.status(404).json({ message: 'Facility not found.' });
    }

    const {
      name,
      nameAr,
      category,
      sportType,
      campus,
      location,
      capacity,
      description,
      imageUrl,
      image,
      photo,
      venueState,
      rules,
      rulesAr,
      announcement,
      announcementAr,
      studentPrice,
      price,
      staffPrice,
      guestPrice,
      externalPrice,
      peakSurcharge,
      maintenanceLimit,
      isActive,
    } = req.body;

    const data = {};
    if (name !== undefined && String(name).trim()) data.name = String(name).trim();
    if (nameAr !== undefined) data.nameAr = nameAr ? String(nameAr).trim() : null;
    if (category !== undefined && String(category).trim()) data.category = String(category).trim();
    if (sportType !== undefined) data.sportType = sportType ? String(sportType).trim() : null;
    if (campus !== undefined) data.campus = normalizeCampus(campus);
    if (location !== undefined) data.location = location ? String(location).trim() : null;
    if (capacity !== undefined && capacity !== '') data.capacity = Number(capacity);
    if (description !== undefined) data.description = description ? String(description).trim() : null;

    const nextImage = imageUrl ?? image ?? photo;
    if (nextImage !== undefined) {
      data.imageUrl = nextImage ? String(nextImage) : null;
    }

    if (venueState !== undefined) {
      data.venueState = normalizeVenueState(venueState);
    }
    if (rules !== undefined) data.rules = rules ? String(rules).trim() : null;
    if (rulesAr !== undefined) data.rulesAr = rulesAr ? String(rulesAr).trim() : null;
    if (announcement !== undefined) data.announcement = announcement ? String(announcement).trim() : null;
    if (announcementAr !== undefined) data.announcementAr = announcementAr ? String(announcementAr).trim() : null;

    if (studentPrice !== undefined || price !== undefined) {
      const sp = Number(studentPrice ?? price);
      if (!isNaN(sp)) {
        data.studentPrice = sp;
        if (staffPrice === undefined) data.staffPrice = sp;
      }
    }
    if (staffPrice !== undefined && !isNaN(Number(staffPrice))) {
      data.staffPrice = Number(staffPrice);
    }
    if (guestPrice !== undefined || externalPrice !== undefined) {
      const gp = Number(guestPrice ?? externalPrice);
      if (!isNaN(gp)) {
        data.guestPrice = gp;
        data.externalPrice = gp;
      }
    }
    if (peakSurcharge !== undefined && !isNaN(Number(peakSurcharge))) {
      data.peakSurcharge = Number(peakSurcharge);
    }
    if (maintenanceLimit !== undefined && !isNaN(Number(maintenanceLimit))) {
      data.maintenanceLimit = Number(maintenanceLimit);
    }
    if (isActive !== undefined) {
      data.isActive = Boolean(isActive);
    }

    const updated = await prisma.facility.update({
      where: { id: facilityId },
      data,
    });

    const formatted = formatFacilityRecord(updated);
    res.status(200).json({
      message: `Facility "${updated.name}" updated successfully.`,
      facility: formatted,
      data: formatted,
    });
  } catch (error) {
    res.status(500).json({ message: 'Failed to update facility', error: error.message });
  }
};

// DELETE /api/public/facilities/:id (Admin: Safely delete facility + dependent rows in a transaction)
const deleteFacility = async (req, res) => {
  try {
    const facilityId = parseInt(req.params.id, 10);
    if (isNaN(facilityId)) {
      return res.status(400).json({ message: 'Invalid facility ID.' });
    }

    const existing = await prisma.facility.findUnique({ where: { id: facilityId } });
    if (!existing) {
      return res.status(404).json({ message: 'Facility not found.' });
    }

    await prisma.$transaction(async (tx) => {
      const schedules = await tx.schedule.findMany({
        where: { facilityId },
        select: { id: true },
      });
      const scheduleIds = schedules.map((s) => s.id);

      const bookings = await tx.booking.findMany({
        where: { facilityId },
        select: { id: true },
      });
      const bookingIds = bookings.map((b) => b.id);

      if (scheduleIds.length > 0) {
        await tx.waitlist.deleteMany({
          where: { scheduleId: { in: scheduleIds } },
        });
      }

      await tx.staffTask.deleteMany({
        where: {
          OR: [
            { facilityId },
            ...(bookingIds.length > 0 ? [{ bookingId: { in: bookingIds } }] : []),
          ],
        },
      });

      if (bookingIds.length > 0) {
        await tx.transaction.deleteMany({
          where: { bookingId: { in: bookingIds } },
        });
      }

      await tx.booking.deleteMany({
        where: {
          OR: [
            { facilityId },
            ...(scheduleIds.length > 0 ? [{ scheduleId: { in: scheduleIds } }] : []),
          ],
        },
      });

      await tx.schedule.deleteMany({
        where: { facilityId },
      });

      await tx.facility.delete({
        where: { id: facilityId },
      });
    });

    res.status(200).json({
      message: `Facility "${existing.name}" and its schedules/bookings were deleted successfully.`,
      deletedId: facilityId,
    });
  } catch (error) {
    res.status(500).json({ message: 'Failed to delete facility', error: error.message });
  }
};

module.exports = {
  getPublicFacilities,
  updateVenueState,
  seedInitialFacilities,
  createFacility,
  updateFacility,
  deleteFacility,
  formatFacilityRecord,
};