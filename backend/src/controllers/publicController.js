const prisma = require('../config/db');

<<<<<<< HEAD
// GET /api/public/facilities?campus=GIU&lang=ar
const getPublicFacilities = async (req, res) => {
  try {
=======
const DEFAULT_FACILITIES = [
  {
    name: 'GIU Padel Court 1',
    nameAr: 'ملعب بادل ١ - الجامعة الألمانية الدولية',
    category: 'Sports',
    campus: 'GIU',
    venueState: 'OPEN',
    rules: 'Non-marking court shoes required. Rackets available at gate.',
    rulesAr: 'يلزم ارتداء حذاء رياضي مناسب للملعب. المضارب متاحة عند البوابة.',
    announcement: 'Open for students, staff, and external commercial bookings.',
    announcementAr: 'مفتوح للطلاب والموظفين والحجوزات الخارجية.',
    studentPrice: 100.00,
    staffPrice: 150.00,
    guestPrice: 350.00,
    peakSurcharge: 50.00,
  },
  {
    name: 'GUC Main Football Pitch',
    nameAr: 'ملعب كرة القدم الرئيسي - الجامعة الألمانية بالقاهرة',
    category: 'Sports',
    campus: 'GUC',
    venueState: 'OPEN',
    rules: 'Maximum 22 players per slot. Turf boots only.',
    rulesAr: 'الحد الأقصى ٢٢ لاعباً. أحذية العشب الصناعي فقط.',
    announcement: 'Evening floodlights included in peak tariff.',
    announcementAr: 'تشمل الفترة المسائية إضاءة الملعب الكاملة.',
    studentPrice: 200.00,
    staffPrice: 300.00,
    guestPrice: 800.00,
    peakSurcharge: 100.00,
  },
  {
    name: 'Berlin Campus Innovation Hall',
    nameAr: 'قاعة الابتكار - حرم برلين',
    category: 'Hall',
    campus: 'BERLIN',
    venueState: 'OPEN',
    rules: 'No food or drinks near projection equipment.',
    rulesAr: 'ممنوع تناول الطعام أو المشروبات بالقرب من أجهزة العرض.',
    announcement: 'Available for external workshops and conferences.',
    announcementAr: 'متاح لورش العمل والمؤتمرات الخارجية.',
    studentPrice: 0.00,
    staffPrice: 50.00,
    guestPrice: 500.00,
    peakSurcharge: 75.00,
  },
];

// GET /api/public/facilities?campus=GIU&lang=ar
const getPublicFacilities = async (req, res) => {
  try {
    const totalCount = await prisma.facility.count();
    if (totalCount === 0) {
      await prisma.facility.createMany({ data: DEFAULT_FACILITIES });
    }

>>>>>>> 36186b61aa58e51dbeeb33fc9bfc2f021c2b5190
    const { campus, category, lang = 'en' } = req.query;
    const isAr = lang.toLowerCase() === 'ar';
    const filter = { isActive: true };

    if (campus) filter.campus = campus.toUpperCase();
    if (category) filter.category = category;

    const facilities = await prisma.facility.findMany({
      where: filter,
      orderBy: { campus: 'asc' },
    });

    const localizedData = facilities.map((f) => ({
      id: f.id,
      name: isAr && f.nameAr ? f.nameAr : f.name,
      category: f.category,
      campus: f.campus,
      venueState: f.venueState,
      rules: isAr && f.rulesAr ? f.rulesAr : f.rules,
      announcement: isAr && f.announcementAr ? f.announcementAr : f.announcement,
      studentPrice: f.studentPrice,
      staffPrice: f.staffPrice,
      guestPrice: f.guestPrice,
      peakSurcharge: f.peakSurcharge,
      hoursPlayed: f.hoursPlayed,
      maintenanceLimit: f.maintenanceLimit,
    }));

    res.status(200).json({
      message: isAr ? 'تم جلب المرافق بنجاح' : 'Multi-campus facilities fetched successfully',
      count: localizedData.length,
      data: localizedData,
    });
  } catch (error) {
    res.status(500).json({ message: 'Error fetching facilities', error: error.message });
  }
};

// PATCH /api/public/facilities/:id/state (Dynamic Venue States: OPEN, EXAM_HALL, TOURNAMENT, MAINTENANCE)
const updateVenueState = async (req, res) => {
  try {
    const { id } = req.params;
    const { venueState, announcement, announcementAr } = req.body;

    const updated = await prisma.facility.update({
      where: { id: parseInt(id) },
      data: {
        venueState,
        ...(announcement && { announcement }),
        ...(announcementAr && { announcementAr }),
      },
    });

    res.status(200).json({
      message: `Facility state changed to ${venueState}. Bookings automatically adjusted.`,
      messageAr: `تم تغيير حالة المرفق إلى ${venueState}`,
      facility: updated,
    });
  } catch (error) {
    res.status(500).json({ message: 'Failed to update venue state', error: error.message });
  }
};

// POST /api/public/seed (Seeds English & Arabic Facilities)
const seedInitialFacilities = async (req, res) => {
  try {
    // Update existing or create bilingual facilities
    await prisma.facility.deleteMany();

    const result = await prisma.facility.createMany({
      data: [
        {
          name: 'GIU Padel Court 1',
          nameAr: 'ملعب بادل ١ - الجامعة الألمانية الدولية',
          category: 'Sports',
          campus: 'GIU',
          venueState: 'OPEN',
          rules: 'Non-marking court shoes required. Rackets available at gate.',
          rulesAr: 'يلزم ارتداء حذاء رياضي مناسب للملعب. المضارب متاحة عند البوابة.',
          announcement: 'Open for students, staff, and external commercial bookings.',
          announcementAr: 'مفتوح للطلاب والموظفين والحجوزات الخارجية.',
          studentPrice: 100.00,
          staffPrice: 150.00,
          guestPrice: 350.00,
          peakSurcharge: 50.00,
        },
        {
          name: 'GUC Main Football Pitch',
          nameAr: 'ملعب كرة القدم الرئيسي - الجامعة الألمانية بالقاهرة',
          category: 'Sports',
          campus: 'GUC',
          venueState: 'OPEN',
          rules: 'Maximum 22 players per slot. Turf boots only.',
          rulesAr: 'الحد الأقصى ٢٢ لاعباً. أحذية العشب الصناعي فقط.',
          announcement: 'Evening floodlights included in peak tariff.',
          announcementAr: 'تشمل الفترة المسائية إضاءة الملعب الكاملة.',
          studentPrice: 200.00,
          staffPrice: 300.00,
          guestPrice: 800.00,
          peakSurcharge: 100.00,
        },
        {
          name: 'Berlin Campus Innovation Hall',
          nameAr: 'قاعة الابتكار - حرم برلين',
          category: 'Hall',
          campus: 'BERLIN',
          venueState: 'OPEN',
          rules: 'No food or drinks near projection equipment.',
          rulesAr: 'ممنوع تناول الطعام أو المشروبات بالقرب من أجهزة العرض.',
          announcement: 'Available for external workshops and conferences.',
          announcementAr: 'متاح لورش العمل والمؤتمرات الخارجية.',
          studentPrice: 0.00,
          staffPrice: 50.00,
          guestPrice: 500.00,
          peakSurcharge: 75.00,
        },
      ],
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

<<<<<<< HEAD
module.exports = { getPublicFacilities, updateVenueState, seedInitialFacilities };
=======
// POST /api/public/facilities (Admin: Create a new campus facility)
const createFacility = async (req, res) => {
  try {
    const {
      name,
      nameAr,
      category = 'Sports',
      campus = 'GIU',
      venueState = 'OPEN',
      rules,
      announcement,
      studentPrice = 100,
      staffPrice = 150,
      guestPrice = 350,
      peakSurcharge = 50,
      maintenanceLimit = 50,
    } = req.body;

    if (!name) {
      return res.status(400).json({ message: 'Facility name is required.' });
    }

    const facility = await prisma.facility.create({
      data: {
        name: String(name).trim(),
        nameAr: nameAr ? String(nameAr).trim() : null,
        category: String(category).trim(),
        campus: ['GIU', 'GUC', 'BERLIN'].includes(String(campus).toUpperCase())
          ? String(campus).toUpperCase()
          : 'GIU',
        venueState: ['OPEN', 'EXAM_HALL', 'TOURNAMENT', 'MAINTENANCE'].includes(String(venueState).toUpperCase())
          ? String(venueState).toUpperCase()
          : 'OPEN',
        rules: rules || 'Standard university sports ground rules apply.',
        announcement: announcement || 'Open for campus reservations.',
        studentPrice: Number(studentPrice),
        staffPrice: Number(staffPrice),
        guestPrice: Number(guestPrice),
        peakSurcharge: Number(peakSurcharge),
        maintenanceLimit: Number(maintenanceLimit || 50),
      },
    });

    res.status(201).json({
      message: 'Facility created successfully.',
      facility,
    });
  } catch (error) {
    res.status(500).json({ message: 'Failed to create facility', error: error.message });
  }
};

module.exports = { getPublicFacilities, updateVenueState, seedInitialFacilities, createFacility };
>>>>>>> 36186b61aa58e51dbeeb33fc9bfc2f021c2b5190
