const prisma = require('../config/db');
const {
  EUR_TO_EGP_RATE,
  normalizeCampus,
  currencyForCampus,
  toEGP,
  getCairoNowParts,
  isTopUpTransaction,
  isTournamentEventRecord,
} = require('../utils/campusHelpers');

const pad2 = (n) => String(n).padStart(2, '0');
const toIsoDateUTC = (d) => `${d.getUTCFullYear()}-${pad2(d.getUTCMonth() + 1)}-${pad2(d.getUTCDate())}`;
const toMonthKey = (isoDateStr) => String(isoDateStr || '').slice(0, 7);

const SHORT_MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

// Build ordered YYYY-MM list covering [fromStr, toStr]
const listMonthsBetween = (fromStr, toStr) => {
  const [fy, fm] = fromStr.split('-').map(Number);
  const [ty, tm] = toStr.split('-').map(Number);
  const months = [];
  let y = fy;
  let m = fm;
  let safety = 0;
  while ((y < ty || (y === ty && m <= tm)) && safety < 120) {
    months.push(`${y}-${pad2(m)}`);
    m += 1;
    if (m > 12) {
      m = 1;
      y += 1;
    }
    safety += 1;
  }
  return months;
};

// Build 4 canonical calendar weeks for a single month:
// Week 1: Days 1-7, Week 2: Days 8-14, Week 3: Days 15-21, Week 4: Days 22-End of Month
const buildFourWeeksForMonth = (monthKey) => {
  const [y, m] = String(monthKey).split('-').map(Number);
  const daysInMonth = new Date(Date.UTC(y, m, 0)).getUTCDate();
  const shortMonth = SHORT_MONTHS[m - 1] || '';
  return [
    { key: 'week-1', week: 1, label: 'Week 1', rangeLabel: 'Days 1–7', tip: `Week 1 (1–7 ${shortMonth} ${y})`, startDay: 1, endDay: 7 },
    { key: 'week-2', week: 2, label: 'Week 2', rangeLabel: 'Days 8–14', tip: `Week 2 (8–14 ${shortMonth} ${y})`, startDay: 8, endDay: 14 },
    { key: 'week-3', week: 3, label: 'Week 3', rangeLabel: 'Days 15–21', tip: `Week 3 (15–21 ${shortMonth} ${y})`, startDay: 15, endDay: 21 },
    { key: 'week-4', week: 4, label: 'Week 4', rangeLabel: `Days 22–${daysInMonth}`, tip: `Week 4 (22–${daysInMonth} ${shortMonth} ${y})`, startDay: 22, endDay: daysInMonth },
  ];
};

const weekIndexForIsoDate = (isoDateStr) => {
  const day = parseInt(String(isoDateStr || '').slice(8, 10), 10);
  if (!Number.isInteger(day) || day < 1) return -1;
  if (day <= 7) return 0;
  if (day <= 14) return 1;
  if (day <= 21) return 2;
  return 3;
};

// Resolve [fromStr, toStr] either from explicit ?from=&to= or from ?period=&month=&year=
// Supports period=1, period=1m, period=3, period=3m, period=6, period=6m, period=12, period=12m, period=1y
const resolveReportDateRange = (query = {}) => {
  const rawPeriod = String(query.period ?? '').trim().toLowerCase();
  const isExplicit1Month =
    rawPeriod === '1' || rawPeriod === '1m' || rawPeriod === '1month' || rawPeriod === 'month';

  const isoPattern = /^\d{4}-\d{2}-\d{2}$/;
  const rawFrom = String(query.from || '').slice(0, 10);
  const rawTo = String(query.to || '').slice(0, 10);

  if (isoPattern.test(rawFrom) && isoPattern.test(rawTo)) {
    const fromStr = rawFrom <= rawTo ? rawFrom : rawTo;
    const toStr = rawFrom <= rawTo ? rawTo : rawFrom;
    return {
      fromStr,
      toStr,
      isExplicit1Month,
    };
  }

  const now = new Date();
  let periodNum = 1;
  if (isExplicit1Month || rawPeriod === '') {
    periodNum = 1;
  } else if (rawPeriod === '1y' || rawPeriod === '1year' || rawPeriod === 'year') {
    periodNum = 12;
  } else {
    const parsed = parseInt(rawPeriod.replace(/[^0-9]/g, ''), 10);
    periodNum = [1, 3, 6, 12].includes(parsed) ? parsed : 3;
  }

  let start;
  let end;

  if (periodNum === 1) {
    const year = Number(query.year || now.getFullYear());
    // Support 0-indexed month (JS Date, sent by frontend) or fallback to current month
    const month = query.month !== undefined && query.month !== ''
      ? Number(query.month)
      : now.getMonth();
    start = new Date(Date.UTC(year, month, 1));
    end = new Date(Date.UTC(year, month + 1, 0));
  } else {
    const n = [3, 6, 12].includes(periodNum) ? periodNum : 3;
    start = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() - n, 1));
    end = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), 0));
  }

  return {
    fromStr: toIsoDateUTC(start),
    toStr: toIsoDateUTC(end),
    isExplicit1Month: periodNum === 1,
  };
};

// GET /api/admin/reports?campus=GIU&from=2026-09-01&to=2026-11-30
// Also supports ?campus=GIU&period=1m&month=11&year=2026
const getAdminReports = async (req, res) => {
  try {
    const rawCampus = String(req.query?.campus || 'GIU').toUpperCase().trim();
    const isAllCampuses = rawCampus === 'ALL';
    const selectedCampus = isAllCampuses ? 'ALL' : normalizeCampus(rawCampus);
    const reportCurrency = isAllCampuses ? 'EGP' : currencyForCampus(selectedCampus);

    const { fromStr, toStr, isExplicit1Month } = resolveReportDateRange(req.query);
    const fromDate = new Date(`${fromStr}T00:00:00.000Z`);
    const toDate = new Date(`${toStr}T23:59:59.999Z`);
    const months = listMonthsBetween(fromStr, toStr);
    const isSingleMonth = isExplicit1Month || months.length === 1;
    const weeksMeta = isSingleMonth ? buildFourWeeksForMonth(months[0]) : [];
    const { todayStr } = getCairoNowParts();
    const now = new Date();

    const convertToReportCurrency = (amount, txCurrency) => {
      const amt = Number(amount || 0);
      if (!Number.isFinite(amt) || amt === 0) return 0;
      const src = String(txCurrency || 'EGP').toUpperCase();
      if (reportCurrency === 'EUR') {
        return src === 'EUR' ? amt : Number((amt / EUR_TO_EGP_RATE).toFixed(2));
      }
      return toEGP(amt, src);
    };

    const [
      allBookings,
      allTransactions,
      allUsers,
      allPrograms,
      allEvents,
      allRedemptions,
    ] = await Promise.all([
      prisma.booking.findMany({
        where: {
          status: { notIn: ['PENDING_PAYMENT', 'EXPIRED'] },
          ...(isAllCampuses ? {} : { facility: { campus: selectedCampus } }),
        },
        include: {
          facility: { select: { id: true, name: true, campus: true, category: true, currency: true } },
          schedule: true,
          secondSchedule: true,
          transaction: true,
          user: { select: { id: true, fullName: true, email: true, role: true, campus: true } },
        },
      }),
      prisma.transaction.findMany({
        include: {
          booking: {
            select: {
              id: true,
              status: true,
              facility: { select: { id: true, name: true, campus: true, currency: true } },
            },
          },
          user: { select: { id: true, campus: true, currency: true } },
        },
      }),
      prisma.user.findMany({
        where: {
          role: { in: ['STUDENT', 'STAFF', 'EXTERNAL_GUEST', 'COACH'] },
          ...(isAllCampuses ? {} : { campus: selectedCampus }),
        },
        select: {
          id: true,
          fullName: true,
          email: true,
          role: true,
          campus: true,
          bannedUntil: true,
          cancellationCount: true,
          createdAt: true,
        },
      }),
      prisma.trainingProgram.findMany({
        where: isAllCampuses ? {} : { university: selectedCampus },
        include: {
          enrollments: true,
        },
      }),
      prisma.campusEvent.findMany({
        where: isAllCampuses ? {} : { campus: selectedCampus },
        include: {
          registrations: {
            include: { user: { select: { id: true, role: true } } },
          },
        },
      }),
      prisma.rewardRedemption.findMany({
        where: {
          redeemedAt: { gte: fromDate, lte: toDate },
          ...(isAllCampuses ? {} : { user: { campus: selectedCampus } }),
        },
        include: {
          rewardItem: true,
          user: { select: { id: true, campus: true } },
        },
      }),
    ]);

    // =========================================================================
    // TAB 1: BOOKINGS
    // =========================================================================
    const bookingsByMonthMap = Object.fromEntries(months.map((m) => [m, 0]));
    const bookingsByWeekCounts = [0, 0, 0, 0];
    const facilityCounts = new Map();
    const hourCounts = new Map();
    const bookerCounts = new Map();
    const activeUserIds = new Set();

    let completedCount = 0;
    let activeCount = 0;
    let cancelledCount = 0;
    const periodBookingList = [];

    for (const b of allBookings) {
      const slotDateIso = b.schedule?.date
        ? (b.schedule.date instanceof Date ? b.schedule.date.toISOString() : String(b.schedule.date)).slice(0, 10)
        : toIsoDateUTC(new Date(b.createdAt));

      if (slotDateIso < fromStr || slotDateIso > toStr) continue;

      const mKey = toMonthKey(slotDateIso);
      if (bookingsByMonthMap[mKey] !== undefined) {
        bookingsByMonthMap[mKey] += 1;
      }
      if (isSingleMonth) {
        const wIdx = weekIndexForIsoDate(slotDateIso);
        if (wIdx >= 0) bookingsByWeekCounts[wIdx] += 1;
      }

      const isCancelled = ['CANCELLED', 'EXPIRED'].includes(b.status);
      const endTimeStr = String(b.secondSchedule?.endTime || b.schedule?.endTime || '23:59').slice(0, 5);
      const endDateTime = new Date(`${slotDateIso}T${endTimeStr}:00+02:00`);
      const isFinished = !isCancelled && (
        b.status === 'COMPLETED' ||
        b.status === 'CHECKED_IN' ||
        (!Number.isNaN(endDateTime.getTime()) && endDateTime.getTime() <= now.getTime())
      );

      if (isCancelled) cancelledCount += 1;
      else if (isFinished) completedCount += 1;
      else activeCount += 1;

      if (b.userId) {
        activeUserIds.add(Number(b.userId));
        const prevUser = bookerCounts.get(b.userId) || {
          userId: b.userId,
          fullName: b.user?.fullName || 'Member',
          email: b.user?.email || '',
          role: b.user?.role || 'STUDENT',
          bookingsCount: 0,
        };
        prevUser.bookingsCount += 1;
        bookerCounts.set(b.userId, prevUser);
      }

      const facName = b.facility?.name || `Facility #${b.facilityId}`;
      facilityCounts.set(facName, (facilityCounts.get(facName) || 0) + 1);

      const slots = [b.schedule, b.secondSchedule].filter(Boolean);
      for (const s of slots) {
        const hr = parseInt(String(s.startTime || '').split(':')[0], 10);
        if (Number.isInteger(hr) && hr >= 0 && hr <= 23) {
          hourCounts.set(hr, (hourCounts.get(hr) || 0) + 1);
        }
      }

      periodBookingList.push({
        id: b.id,
        facilityId: b.facilityId,
        facilityName: facName,
        category: b.facility?.category || null,
        userId: b.userId,
        userName: b.user?.fullName || 'Member',
        date: slotDateIso,
        startTime: b.schedule?.startTime || '',
        endTime: endTimeStr,
        slotCount: b.slotCount || (b.secondScheduleId ? 2 : 1),
        status: b.status,
        amount: b.transaction ? Number(b.transaction.amount || 0) : 0,
        currency: b.transaction?.currency || currencyForCampus(b.facility?.campus),
        paymentMethod: b.transaction?.paymentMethod || null,
      });
    }

    const totalBookings = completedCount + activeCount + cancelledCount;
    const topFacilities = Array.from(facilityCounts.entries())
      .map(([name, reservations]) => ({ name, reservations }))
      .sort((a, b) => b.reservations - a.reservations)
      .slice(0, 5);

    const peakHours = Array.from(hourCounts.entries())
      .map(([hour, count]) => ({ hour, count }))
      .sort((a, b) => b.count - a.count);

    // =========================================================================
    // TAB 2: REVENUE (Bookings + Programs + Campus Events + Tournaments, with legacy reconciliation)
    // =========================================================================
    const programCampusMap = new Map(allPrograms.map((p) => [Number(p.id), normalizeCampus(p.university)]));
    const eventInfoMap = new Map(
      allEvents.map((e) => [Number(e.id), { campus: normalizeCampus(e.campus), isTournament: isTournamentEventRecord(e) }])
    );

    if (!isAllCampuses) {
      const [otherProgs, otherEvs] = await Promise.all([
        prisma.trainingProgram.findMany({ select: { id: true, university: true } }),
        prisma.campusEvent.findMany({ select: { id: true, campus: true, category: true, categoryLabel: true } }),
      ]);
      otherProgs.forEach((p) => programCampusMap.set(Number(p.id), normalizeCampus(p.university)));
      otherEvs.forEach((e) =>
        eventInfoMap.set(Number(e.id), { campus: normalizeCampus(e.campus), isTournament: isTournamentEventRecord(e) })
      );
    }

    const revenueByMonthMap = Object.fromEntries(months.map((m) => [m, 0]));
    const revenueByWeekAmounts = [0, 0, 0, 0];
    const revenueByPaymentMethod = {};
    const revenueByFacility = new Map();
    const revenueByActivity = { bookings: 0, programs: 0, events: 0, tournaments: 0 };

    const coveredProgramPairs = new Set();
    const coveredEventPairs = new Set();

    const addRevenueAmount = ({ dateIso, converted, activityBucket, methodKey, facLabel = null }) => {
      const mKey = toMonthKey(dateIso);
      if (revenueByMonthMap[mKey] !== undefined) {
        revenueByMonthMap[mKey] = Number((revenueByMonthMap[mKey] + converted).toFixed(2));
      }
      if (isSingleMonth) {
        const wIdx = weekIndexForIsoDate(dateIso);
        if (wIdx >= 0) {
          revenueByWeekAmounts[wIdx] = Number((revenueByWeekAmounts[wIdx] + converted).toFixed(2));
        }
      }
      revenueByActivity[activityBucket] = Number(((revenueByActivity[activityBucket] || 0) + converted).toFixed(2));
      revenueByPaymentMethod[methodKey] = Number(((revenueByPaymentMethod[methodKey] || 0) + converted).toFixed(2));
      if (facLabel) {
        revenueByFacility.set(facLabel, Number(((revenueByFacility.get(facLabel) || 0) + converted).toFixed(2)));
      }
    };

    for (const tx of allTransactions) {
      if (isTopUpTransaction(tx)) continue;

      const refUpper = String(tx.transactionRef || '').toUpperCase();
      const txType = String(tx.transactionType || '').toUpperCase();

      // Track ALL program/event pairs regardless of status/date so legacy reconciliation never duplicates or includes unpaid cash
      if (tx.bookingId == null && (txType === 'PROGRAM' || tx.programId != null || refUpper.startsWith('PROG-'))) {
        let pid = tx.programId ? Number(tx.programId) : null;
        if (!pid) {
          const m = /^PROG-(\d+)-/i.exec(refUpper);
          if (m) pid = Number(m[1]);
        }
        if (tx.userId && pid) coveredProgramPairs.add(`${tx.userId}:${pid}`);
      } else if (tx.bookingId == null && (txType === 'EVENT' || tx.eventId != null || refUpper.startsWith('EVENT-'))) {
        let eid = tx.eventId ? Number(tx.eventId) : null;
        if (!eid) {
          const m = /^EVENT-(\d+)-/i.exec(refUpper);
          if (m) eid = Number(m[1]);
        }
        if (tx.userId && eid) coveredEventPairs.add(`${tx.userId}:${eid}`);
      }

      if (!['PAID', 'COMPLETED'].includes(tx.paymentStatus)) continue;
      const created = new Date(tx.createdAt);
      if (created < fromDate || created > toDate) continue;

      const rawAmt = Number(tx.amount || 0);
      if (rawAmt <= 0) continue;

      let txCampus = tx.campus ? normalizeCampus(tx.campus) : null;
      let txCurrency = tx.currency || null;
      let activityBucket = 'bookings';
      let facLabel = null;

      if (tx.bookingId != null) {
        if (tx.booking && ['CANCELLED', 'EXPIRED', 'PENDING_PAYMENT'].includes(tx.booking.status)) {
          continue;
        }
        txCampus = tx.booking?.facility?.campus
          ? normalizeCampus(tx.booking.facility.campus)
          : (txCampus || 'GIU');
        txCurrency = String(txCurrency || '').toUpperCase() === 'EUR' ? 'EUR' : currencyForCampus(txCampus);
        facLabel = tx.booking?.facility?.name || 'Facility Booking';
        activityBucket = 'bookings';
      } else if (txType === 'PROGRAM' || tx.programId != null || refUpper.startsWith('PROG-')) {
        let pid = tx.programId ? Number(tx.programId) : null;
        if (!pid) {
          const m = /^PROG-(\d+)-/i.exec(refUpper);
          if (m) pid = Number(m[1]);
        }
        txCampus = (pid && programCampusMap.get(pid)) || txCampus || 'GIU';
        txCurrency = String(txCurrency || '').toUpperCase() === 'EUR' ? 'EUR' : currencyForCampus(txCampus);
        activityBucket = 'programs';
      } else if (txType === 'EVENT' || tx.eventId != null || refUpper.startsWith('EVENT-')) {
        let eid = tx.eventId ? Number(tx.eventId) : null;
        if (!eid) {
          const m = /^EVENT-(\d+)-/i.exec(refUpper);
          if (m) eid = Number(m[1]);
        }
        const evInfo = eid ? eventInfoMap.get(eid) : null;
        txCampus = evInfo?.campus || txCampus || 'GIU';
        txCurrency = String(txCurrency || '').toUpperCase() === 'EUR' ? 'EUR' : currencyForCampus(txCampus);
        activityBucket = evInfo?.isTournament ? 'tournaments' : 'events';
      } else {
        continue;
      }

      if (!isAllCampuses && txCampus !== selectedCampus) continue;

      const converted = convertToReportCurrency(rawAmt, txCurrency);
      const txDateIso = toIsoDateUTC(created);
      const methodKey = String(tx.paymentMethod || 'UNIVERSITY_CREDIT').toUpperCase();
      addRevenueAmount({ dateIso: txDateIso, converted, activityBucket, methodKey, facLabel });
    }

    // Reconcile legacy PAID ProgramEnrollment rows without a matching Transaction row
    for (const p of allPrograms) {
      const pCampus = normalizeCampus(p.university);
      if (!isAllCampuses && pCampus !== selectedCampus) continue;
      const pCurrency = String(p.currency || '').toUpperCase() === 'EUR' ? 'EUR' : currencyForCampus(pCampus);

      for (const enr of (p.enrollments || [])) {
        if (enr.status !== 'ACTIVE') continue;
        const amt = Number(enr.amountPaid || 0);
        if (amt <= 0) continue;
        const pm = String(enr.paymentMethod || 'UNIVERSITY_CREDIT').toUpperCase();
        if (pm.includes('CASH') || pm.includes('FREE')) continue;
        if (coveredProgramPairs.has(`${enr.userId}:${p.id}`)) continue;

        const enrDate = new Date(enr.enrolledAt);
        if (enrDate < fromDate || enrDate > toDate) continue;

        const converted = convertToReportCurrency(amt, pCurrency);
        addRevenueAmount({
          dateIso: toIsoDateUTC(enrDate),
          converted,
          activityBucket: 'programs',
          methodKey: pm,
        });
      }
    }

    // Reconcile legacy PAID EventRegistration rows (Events & Tournaments) without a matching Transaction row
    for (const ev of allEvents) {
      if (ev.isFree) continue;
      const evCampus = normalizeCampus(ev.campus);
      if (!isAllCampuses && evCampus !== selectedCampus) continue;
      const evCurrency = String(ev.currency || '').toUpperCase() === 'EUR' ? 'EUR' : currencyForCampus(evCampus);
      const isTourn = isTournamentEventRecord(ev);

      for (const reg of (ev.registrations || [])) {
        if (reg.status !== 'REGISTERED') continue;
        if (coveredEventPairs.has(`${reg.userId}:${ev.id}`)) continue;
        if (String(reg.teamName || '').toUpperCase().includes('CASH')) continue;

        const regDate = new Date(reg.createdAt);
        if (regDate < fromDate || regDate > toDate) continue;

        const isGuest = String(reg.user?.role || '').toUpperCase() === 'EXTERNAL_GUEST';
        const studentFee = ev.studentPrice != null ? Number(ev.studentPrice) : Number(ev.entryFee || 0);
        const externalFee = ev.externalPrice != null ? Number(ev.externalPrice) : studentFee;
        const fee = isGuest ? externalFee : studentFee;
        if (fee <= 0) continue;

        const converted = convertToReportCurrency(fee, evCurrency);
        addRevenueAmount({
          dateIso: toIsoDateUTC(regDate),
          converted,
          activityBucket: isTourn ? 'tournaments' : 'events',
          methodKey: 'UNIVERSITY_CREDIT',
        });
      }
    }

    const revenueByWeek = isSingleMonth
      ? weeksMeta.map((w, idx) => ({
          ...w,
          month: w.label,
          gross: Number((revenueByWeekAmounts[idx] || 0).toFixed(2)),
        }))
      : undefined;

    const revenueByMonth = isSingleMonth
      ? revenueByWeek
      : months.map((month) => ({
          month,
          gross: Number((revenueByMonthMap[month] || 0).toFixed(2)),
        }));

    const grossTotal = Number(revenueByMonth.reduce((s, x) => s + x.gross, 0).toFixed(2));
    const maintenanceTotal = Number((grossTotal * 0.2).toFixed(2));
    const netTotal = Number((grossTotal - maintenanceTotal).toFixed(2));

    // =========================================================================
    // TAB 3: USERS
    // =========================================================================
    const byRole = { students: 0, staff: 0, external: 0, coaches: 0 };
    const regsByMonthMap = Object.fromEntries(months.map((m) => [m, 0]));
    const regsByWeekCounts = [0, 0, 0, 0];
    let newRegistrations = 0;
    let bannedUsers = 0;

    for (const u of allUsers) {
      if (u.role === 'STUDENT') byRole.students += 1;
      else if (u.role === 'STAFF') byRole.staff += 1;
      else if (u.role === 'EXTERNAL_GUEST') byRole.external += 1;
      else if (u.role === 'COACH') byRole.coaches += 1;

      if ((u.bannedUntil && new Date(u.bannedUntil) > now) || Number(u.cancellationCount || 0) >= 5) {
        bannedUsers += 1;
      }

      const created = new Date(u.createdAt);
      if (created >= fromDate && created <= toDate) {
        newRegistrations += 1;
        const createdIso = toIsoDateUTC(created);
        const mKey = toMonthKey(createdIso);
        if (regsByMonthMap[mKey] !== undefined) {
          regsByMonthMap[mKey] += 1;
        }
        if (isSingleMonth) {
          const wIdx = weekIndexForIsoDate(createdIso);
          if (wIdx >= 0) regsByWeekCounts[wIdx] += 1;
        }
      }
    }

    // =========================================================================
    // TAB 4: ACTIVITIES (Programs, Events, Tournaments, Offers) + Weekly/Monthly Series
    // =========================================================================
    const activitiesByMonthMap = Object.fromEntries(
      months.map((m) => [m, { programs: 0, events: 0, tournaments: 0, offers: 0, total: 0 }])
    );
    const activitiesByWeekBuckets = [0, 1, 2, 3].map(() => ({
      programs: 0,
      events: 0,
      tournaments: 0,
      offers: 0,
      total: 0,
    }));

    const bumpActivity = (isoDateStr, field) => {
      const mKey = toMonthKey(isoDateStr);
      if (activitiesByMonthMap[mKey]) {
        activitiesByMonthMap[mKey][field] += 1;
        activitiesByMonthMap[mKey].total += 1;
      }
      if (isSingleMonth) {
        const wIdx = weekIndexForIsoDate(isoDateStr);
        if (wIdx >= 0) {
          activitiesByWeekBuckets[wIdx][field] += 1;
          activitiesByWeekBuckets[wIdx].total += 1;
        }
      }
    };

    let programTotalRegistrations = 0;
    let programActiveParticipants = 0;
    let completedPrograms = 0;

    for (const p of allPrograms) {
      const pEnd = String(p.endDate || '').slice(0, 10);
      if (pEnd && pEnd < todayStr && pEnd >= fromStr && pEnd <= toStr) {
        completedPrograms += 1;
      }
      for (const enr of (p.enrollments || [])) {
        const enrDate = new Date(enr.enrolledAt);
        const inPeriod = enrDate >= fromDate && enrDate <= toDate;
        if (inPeriod) {
          programTotalRegistrations += 1;
          bumpActivity(toIsoDateUTC(enrDate), 'programs');
          if (enr.userId) activeUserIds.add(Number(enr.userId));
        }
        if (enr.status === 'ACTIVE' && (inPeriod || (p.startDate <= toStr && pEnd >= fromStr))) {
          programActiveParticipants += 1;
        }
      }
    }

    let eventTotalRegistrations = 0;
    let eventCapacitySum = 0;
    let eventRegisteredSum = 0;

    let tournamentTotalRegistrations = 0;
    let tournamentActiveCount = 0;
    let tournamentCapacitySum = 0;
    let tournamentRegisteredSum = 0;

    for (const ev of allEvents) {
      const isTourn = isTournamentEventRecord(ev);
      const evStart = String(ev.date || '').slice(0, 10);
      const evEnd = String(ev.endDate || ev.date || '').slice(0, 10);
      const overlapsPeriod = evStart <= toStr && evEnd >= fromStr;
      const activeRegs = (ev.registrations || []).filter((r) => r.status === 'REGISTERED');
      const regsInPeriod = activeRegs.filter((r) => {
        const d = new Date(r.createdAt);
        return d >= fromDate && d <= toDate;
      });
      regsInPeriod.forEach((r) => {
        if (r.userId) activeUserIds.add(Number(r.userId));
        bumpActivity(toIsoDateUTC(new Date(r.createdAt)), isTourn ? 'tournaments' : 'events');
      });

      if (isTourn) {
        tournamentTotalRegistrations += regsInPeriod.length;
        if (ev.status === 'OPEN' && evEnd >= todayStr) {
          tournamentActiveCount += 1;
        }
        if (overlapsPeriod || regsInPeriod.length > 0) {
          tournamentCapacitySum += Number(ev.capacity || 0);
          tournamentRegisteredSum += activeRegs.length;
        }
      } else {
        eventTotalRegistrations += regsInPeriod.length;
        if (overlapsPeriod || regsInPeriod.length > 0) {
          eventCapacitySum += Number(ev.capacity || 0);
          eventRegisteredSum += activeRegs.length;
        }
      }
    }

    const eventFillRate = eventCapacitySum > 0
      ? Math.min(100, Math.round((eventRegisteredSum / eventCapacitySum) * 100))
      : 0;
    const tournamentFillRate = tournamentCapacitySum > 0
      ? Math.min(100, Math.round((tournamentRegisteredSum / tournamentCapacitySum) * 100))
      : 0;

    const offersClaimed = allRedemptions.length;
    const offersRedeemed = allRedemptions.filter(
      (r) => Boolean(r.isUsed) || (r.rewardItem && r.rewardItem.rewardType !== 'DISCOUNT_CODE')
    ).length;
    const offersPointsSpent = allRedemptions.reduce((sum, r) => sum + Number(r.pointsSpent || 0), 0);

    for (const r of allRedemptions) {
      bumpActivity(toIsoDateUTC(new Date(r.redeemedAt)), 'offers');
    }

    const topBookers = Array.from(bookerCounts.values())
      .sort((a, b) => b.bookingsCount - a.bookingsCount)
      .slice(0, 5);

    const bookingsByWeek = isSingleMonth
      ? weeksMeta.map((w, idx) => ({ ...w, month: w.label, count: bookingsByWeekCounts[idx] || 0 }))
      : undefined;

    const registrationsByWeek = isSingleMonth
      ? weeksMeta.map((w, idx) => ({ ...w, month: w.label, count: regsByWeekCounts[idx] || 0 }))
      : undefined;

    const activitiesByWeek = isSingleMonth
      ? weeksMeta.map((w, idx) => ({
          ...w,
          month: w.label,
          ...activitiesByWeekBuckets[idx],
        }))
      : undefined;

    const activitiesByMonth = isSingleMonth
      ? activitiesByWeek
      : months.map((month) => ({
          month,
          ...(activitiesByMonthMap[month] || { programs: 0, events: 0, tournaments: 0, offers: 0, total: 0 }),
        }));

    res.status(200).json({
      campus: selectedCampus,
      currency: reportCurrency,
      eurToEgpRate: EUR_TO_EGP_RATE,
      from: fromStr,
      to: toStr,
      granularity: isSingleMonth ? 'week' : 'month',
      period: isSingleMonth ? '1m' : `${months.length}m`,
      ...(isSingleMonth ? { weeks: weeksMeta } : {}),
      bookings: {
        total: totalBookings,
        ...(isSingleMonth ? { byWeek: bookingsByWeek } : {}),
        byMonth: isSingleMonth
          ? bookingsByWeek
          : months.map((month) => ({ month, count: bookingsByMonthMap[month] || 0 })),
        status: {
          completed: completedCount,
          active: activeCount,
          cancelled: cancelledCount,
        },
        topFacilities,
        peakHours,
        list: periodBookingList,
      },
      revenue: {
        currency: reportCurrency,
        ...(isSingleMonth ? { byWeek: revenueByWeek } : {}),
        byMonth: revenueByMonth,
        gross: grossTotal,
        maintenance: maintenanceTotal,
        net: netTotal,
        byPaymentMethod: revenueByPaymentMethod,
        byActivity: revenueByActivity,
        byFacility: Array.from(revenueByFacility.entries())
          .map(([name, revenue]) => ({ name, revenue }))
          .sort((a, b) => b.revenue - a.revenue),
      },
      users: {
        byRole,
        registrations: newRegistrations,
        active: activeUserIds.size,
        banned: bannedUsers,
        cancelledBookings: cancelledCount,
        ...(isSingleMonth ? { registrationsByWeek } : {}),
        registrationsByMonth: isSingleMonth
          ? registrationsByWeek
          : months.map((month) => ({ month, count: regsByMonthMap[month] || 0 })),
        topBookers,
      },
      activities: {
        ...(isSingleMonth ? { byWeek: activitiesByWeek } : {}),
        byMonth: activitiesByMonth,
        programs: {
          totalRegistrations: programTotalRegistrations,
          activeParticipants: programActiveParticipants,
          completed: completedPrograms,
        },
        events: {
          totalRegistrations: eventTotalRegistrations,
          fillRate: eventFillRate,
        },
        tournaments: {
          totalRegistrations: tournamentTotalRegistrations,
          active: tournamentActiveCount,
          fillRate: tournamentFillRate,
        },
        offers: {
          claimed: offersClaimed,
          redeemed: offersRedeemed,
          pointsSpent: offersPointsSpent,
        },
      },
    });
  } catch (error) {
    res.status(500).json({ message: 'Failed to generate admin report', error: error.message });
  }
};

module.exports = {
  getAdminReports,
};
