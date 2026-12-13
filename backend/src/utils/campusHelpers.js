// Shared Multi-Campus Helpers: Currency, Friday Hours, Categories, Phone Validation, Payments & Universal Discount Engine

const EUR_TO_EGP_RATE = 55;

const STANDARD_SLOTS = [
  ['17:00', '18:00'],
  ['18:00', '19:00'],
  ['19:00', '20:00'],
  ['20:00', '21:00'],
  ['21:00', '22:00'],
  ['22:00', '23:00'],
];

const FRIDAY_SLOTS = [
  ['08:00', '09:00'],
  ['09:00', '10:00'],
  ['10:00', '11:00'],
  ['11:00', '12:00'],
  ['12:00', '13:00'],
  ['13:00', '14:00'],
  ['14:00', '15:00'],
  ['15:00', '16:00'],
  ['16:00', '17:00'],
  ['17:00', '18:00'],
  ['18:00', '19:00'],
  ['19:00', '20:00'],
  ['20:00', '21:00'],
  ['21:00', '22:00'],
  ['22:00', '23:00'],
];

const normalizeCampus = (val) => {
  if (!val) return 'GIU';
  const v = String(val).toUpperCase().trim();
  if (v.includes('ULM')) return 'ULM';
  if (v.includes('BERLIN') || v.includes('GERMANY')) return 'BERLIN';
  if (v.includes('GUC') || v.includes('CAIRO')) return 'GUC';
  return 'GIU';
};

const isEuroCampus = (val) => {
  const c = String(val || '').toUpperCase().trim();
  return c.includes('BERLIN') || c.includes('ULM') || c === 'EUR';
};

const currencyForCampus = (campus) => (isEuroCampus(campus) ? 'EUR' : 'EGP');

const toEGP = (amount, currencyOrCampus) => {
  const num = Number(amount || 0);
  if (!Number.isFinite(num)) return 0;
  const isEur = String(currencyOrCampus || '').toUpperCase().trim() === 'EUR' || isEuroCampus(currencyOrCampus);
  return Number((isEur ? num * EUR_TO_EGP_RATE : num).toFixed(2));
};

// Pure Cairo calendar date & time (immune to UTC server midnight shifts)
const getCairoNowParts = (now = new Date()) => {
  try {
    const formatter = new Intl.DateTimeFormat('en-CA', {
      timeZone: 'Africa/Cairo',
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
      hour: '2-digit',
      minute: '2-digit',
      hour12: false,
    });
    const parts = Object.fromEntries(
      formatter.formatToParts(now).map((p) => [p.type, p.value])
    );
    const hour = Number(parts.hour) === 24 ? 0 : Number(parts.hour);
    const minute = Number(parts.minute) || 0;
    return {
      todayStr: `${parts.year}-${parts.month}-${parts.day}`,
      hour,
      minute,
      minutesNow: hour * 60 + minute,
    };
  } catch {
    const pad = (n) => String(n).padStart(2, '0');
    const hour = now.getHours();
    const minute = now.getMinutes();
    return {
      todayStr: `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`,
      hour,
      minute,
      minutesNow: hour * 60 + minute,
    };
  }
};

// Pure calendar weekday for YYYY-MM-DD using Date.UTC (5 = Friday)
const getWeekdayUTC = (isoDateStr) => {
  const clean = String(isoDateStr || '').slice(0, 10);
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(clean);
  if (!match) return -1;
  const [, y, m, d] = match;
  return new Date(Date.UTC(Number(y), Number(m) - 1, Number(d))).getUTCDay();
};

const isFridayDate = (isoDateStr) => getWeekdayUTC(isoDateStr) === 5;

const getCanonicalSlotsForDate = (isoDateStr) =>
  isFridayDate(isoDateStr) ? FRIDAY_SLOTS : STANDARD_SLOTS;

const isPrintCategory = (category, sportType = '') => {
  const text = `${String(category || '')} ${String(sportType || '')}`.toLowerCase();
  return (
    String(category || '').toLowerCase().trim() === 'print' ||
    text.includes('print') ||
    text.includes('stationery')
  );
};

const isFreeFacility = (facility) => {
  if (!facility) return false;
  return Boolean(facility.isFree) || isPrintCategory(facility.category, facility.sportType);
};

// Canonical facility category key resolver matching frontend/src/utils/campusCategories.js
const resolveCanonicalCategory = (category, sportType = '') => {
  const rawCat = String(category || '').toLowerCase().replace(/_/g, ' ').trim();
  const directMap = {
    sport: 'sport',
    sports: 'sport',
    'sports facilities': 'sport',
    'sport facilities': 'sport',
    tutorial: 'tutorial',
    'tutorial rooms and labs': 'tutorial',
    'tutorial rooms & labs': 'tutorial',
    labs: 'labs',
    lab: 'labs',
    laboratories: 'labs',
    laboratory: 'labs',
    study: 'study',
    'study rooms & library': 'study',
    'study rooms and library': 'study',
    lecture: 'lecture',
    'lecture and exam halls': 'lecture',
    'lecture & exam halls': 'lecture',
    events: 'events',
    event: 'events',
    'event hall': 'events',
    'event halls': 'events',
    'events space': 'events',
    work: 'work',
    'work spaces': 'work',
    workspaces: 'work',
    workspace: 'work',
    print: 'print',
    'stationery & printing space': 'print',
    'stationery and printing space': 'print',
    music: 'music',
    'theater & music studio': 'music',
    'theater and music studio': 'music',
  };
  if (directMap[rawCat]) return directMap[rawCat];

  const text = `${rawCat} ${String(sportType || '').toLowerCase().replace(/_/g, ' ').trim()}`.trim();
  if (!text) return 'sport';
  if (text.includes('table tennis') || text.includes('tabletennis')) return 'sport';
  if (text.includes('tutorial')) return 'tutorial';
  if (text.includes('laborator') || /\blabs?\b/.test(text)) return 'labs';
  if (text.includes('lecture') || text.includes('exam')) return 'lecture';
  if (text.includes('event') || text.includes('conference') || text.includes('innovation')) return 'events';
  if (text.includes('work')) return 'work';
  if (text.includes('print') || text.includes('stationery')) return 'print';
  if (text.includes('theater') || text.includes('theatre') || text.includes('music') || text.includes('studio')) return 'music';
  if (text.includes('study') || text.includes('library')) return 'study';
  if (
    text.includes('sport') ||
    text.includes('court') ||
    text.includes('pool') ||
    text.includes('gym') ||
    text.includes('pitch') ||
    text.includes('padel') ||
    text.includes('tennis') ||
    text.includes('basket') ||
    text.includes('football') ||
    text.includes('turf')
  ) {
    return 'sport';
  }
  return rawCat || 'sport';
};

// Sports Facilities ('sport') and Event Halls ('events') do NOT have Building / Floor / Room.
// Every other facility category REQUIRES Building, Floor, AND Room.
const NO_LOCATION_CATEGORIES = new Set(['sport', 'events']);

const isExcludedFromBuildingFloorRoom = (category, sportType = '') => {
  const canonical = resolveCanonicalCategory(category, sportType);
  return NO_LOCATION_CATEGORIES.has(canonical);
};

// Canonical Facility Subcategories per Campus & Category
const FACILITY_SUBCATEGORIES = {
  GIU: {
    tutorial: ['Tutorial Room', 'Computer Lab'],
    lecture: ['Lecture Hall', 'Exam Hall'],
    work: ['Library', 'Design', 'Architecture', 'Physical Therapy'],
  },
  GUC: {
    tutorial: ['Tutorial Room', 'Computer Lab'],
    lecture: ['Lecture Hall', 'Exam Hall'],
    work: ['Library', 'Applied Arts', 'Dentistry'],
  },
  BERLIN: {
    tutorial: ['Tutorial Room', 'Computer Lab'],
    lecture: ['Lecture Hall', 'Exam Hall'],
    work: ['PC Pool', 'Library'],
  },
};

const SUBCATEGORY_ALIASES = {
  'tutorial room': 'Tutorial Room',
  'tutorial rooms': 'Tutorial Room',
  tutorial: 'Tutorial Room',
  'computer lab': 'Computer Lab',
  'computers lab': 'Computer Lab',
  'computer labs': 'Computer Lab',
  'computers labs': 'Computer Lab',
  'comp lab': 'Computer Lab',
  'lecture hall': 'Lecture Hall',
  'lecture halls': 'Lecture Hall',
  lecture: 'Lecture Hall',
  'exam hall': 'Exam Hall',
  'exam halls': 'Exam Hall',
  exam: 'Exam Hall',
  library: 'Library',
  libraries: 'Library',
  design: 'Design',
  'design studio': 'Design',
  'design space': 'Design',
  architecture: 'Architecture',
  arch: 'Architecture',
  'physical therapy': 'Physical Therapy',
  physiotherapy: 'Physical Therapy',
  'applied arts': 'Applied Arts',
  'applied art': 'Applied Arts',
  dentistry: 'Dentistry',
  dental: 'Dentistry',
  'pc pool': 'PC Pool',
  pcpool: 'PC Pool',
  'computer pool': 'PC Pool',
};

const normalizeSubCategoryName = (rawSubCategory) => {
  const cleaned = String(rawSubCategory ?? '')
    .trim()
    .replace(/[_-]+/g, ' ')
    .replace(/\s+/g, ' ');
  if (!cleaned) return null;
  const lower = cleaned.toLowerCase();
  if (SUBCATEGORY_ALIASES[lower]) return SUBCATEGORY_ALIASES[lower];
  return cleaned;
};

const getAllowedSubCategories = (campus, category, sportType = '') => {
  const normCampus = normalizeCampus(campus);
  const canonCategory = resolveCanonicalCategory(category, sportType);
  return FACILITY_SUBCATEGORIES[normCampus]?.[canonCategory] || [];
};

const validateAndNormalizeSubCategory = (campus, category, rawSubCategory, sportType = '') => {
  if (rawSubCategory === undefined || rawSubCategory === null || String(rawSubCategory).trim() === '') {
    return { subCategory: null, provided: false, allowed: getAllowedSubCategories(campus, category, sportType) };
  }

  const normCampus = normalizeCampus(campus);
  const canonCategory = resolveCanonicalCategory(category, sportType);
  const allowed = FACILITY_SUBCATEGORIES[normCampus]?.[canonCategory] || [];
  const normalized = normalizeSubCategoryName(rawSubCategory);

  if (allowed.length === 0) {
    return {
      error: `Subcategories are not supported for category "${canonCategory}" on campus ${normCampus}.`,
      allowed: [],
    };
  }

  const matched = allowed.find((opt) => opt.toLowerCase() === String(normalized || '').toLowerCase());
  if (!matched) {
    return {
      error: `Invalid subcategory "${String(rawSubCategory).trim()}" for ${normCampus} (${canonCategory}). Allowed options: ${allowed.join(', ')}.`,
      allowed,
    };
  }

  return { subCategory: matched, provided: true, allowed };
};

// Strictly 11 numeric digits starting with 0 (e.g. 01012345678)
const validateStrictPhone = (phoneInput, label = 'Phone number') => {
  const raw = String(phoneInput ?? '').trim();
  if (!raw) {
    return { error: `${label} is required.` };
  }
  const stripped = raw.replace(/\s+/g, '');
  if (!/^\d+$/.test(stripped)) {
    return { error: `${label} must contain digits only (no letters or special characters).` };
  }
  if (!/^0\d{10}$/.test(stripped)) {
    return { error: `${label} must be exactly 11 digits starting with 0 (e.g. 01012345678).` };
  }
  return { phone: stripped };
};

// Egyptian Mobile Wallet Providers & Exact Prefix Validation
const MOBILE_WALLET_PROVIDERS = {
  VODAFONE: { code: 'VODAFONE', label: 'Vodafone Cash', prefix: '010', regex: /^010\d{8}$/ },
  ETISALAT: { code: 'ETISALAT', label: 'Etisalat Cash', prefix: '011', regex: /^011\d{8}$/ },
  ORANGE: { code: 'ORANGE', label: 'Orange Cash', prefix: '012', regex: /^012\d{8}$/ },
  WE: { code: 'WE', label: 'WE Cash', prefix: '015', regex: /^015\d{8}$/ },
};

const normalizeMobileWalletProvider = (rawProvider) => {
  if (rawProvider === undefined || rawProvider === null || String(rawProvider).trim() === '') {
    return null;
  }
  const v = String(rawProvider).toUpperCase().trim().replace(/[\s-]+/g, '_');
  if (v.includes('VODAFONE') || v === '010') return 'VODAFONE';
  if (v.includes('ETISALAT') || v === 'E&' || v === '011') return 'ETISALAT';
  if (v.includes('ORANGE') || v === '012') return 'ORANGE';
  if (v === 'WE' || v.startsWith('WE_') || v.includes('WEPAY') || v.includes('WECASH') || v === '015') {
    return 'WE';
  }
  return 'INVALID';
};

const inferMobileWalletProviderFromMethod = (rawMethod) => {
  const v = String(rawMethod || '').toUpperCase().trim();
  if (!v) return null;
  if (v.includes('VODAFONE')) return 'VODAFONE';
  if (v.includes('ETISALAT')) return 'ETISALAT';
  if (v.includes('ORANGE')) return 'ORANGE';
  if (v.includes('WE_PAY') || v.includes('WE_CASH') || v.includes('WEPAY') || v.includes('WECASH')) return 'WE';
  return null;
};

const validateMobileWalletPhone = (phoneInput, rawProvider = null) => {
  const providerKey = normalizeMobileWalletProvider(rawProvider);
  if (providerKey === 'INVALID') {
    return {
      error: 'Invalid mobile wallet provider. Please select Vodafone, Etisalat, Orange, or WE.',
    };
  }

  const raw = String(phoneInput ?? '').trim();
  if (!raw) {
    if (providerKey) {
      const meta = MOBILE_WALLET_PROVIDERS[providerKey];
      return { error: `${meta.label} numbers must be 11 digits starting with ${meta.prefix}.` };
    }
    return {
      error: 'Mobile wallet number is required and must be 11 digits starting with 010, 011, 012, or 015.',
    };
  }

  const stripped = raw.replace(/\s+/g, '');
  if (!/^\d+$/.test(stripped)) {
    if (providerKey) {
      const meta = MOBILE_WALLET_PROVIDERS[providerKey];
      return { error: `${meta.label} numbers must be 11 digits starting with ${meta.prefix}.` };
    }
    return { error: 'Mobile wallet phone number must contain digits only.' };
  }

  if (providerKey) {
    const meta = MOBILE_WALLET_PROVIDERS[providerKey];
    if (!meta.regex.test(stripped)) {
      return {
        error: `${meta.label} numbers must be 11 digits starting with ${meta.prefix}.`,
      };
    }
  }

  if (!/^01[0125]\d{8}$/.test(stripped)) {
    return {
      error: 'Mobile wallet numbers must be 11 digits starting with 010 (Vodafone), 011 (Etisalat), 012 (Orange), or 015 (WE).',
    };
  }

  const inferred =
    providerKey ||
    (stripped.startsWith('010')
      ? 'VODAFONE'
      : stripped.startsWith('011')
        ? 'ETISALAT'
        : stripped.startsWith('012')
          ? 'ORANGE'
          : 'WE');

  return {
    phone: stripped,
    provider: inferred,
    providerLabel: MOBILE_WALLET_PROVIDERS[inferred].label,
  };
};

// Shared Top-Up detection (used across Analytics & Reports so top-ups are NEVER counted as revenue)
const isTopUpTransaction = (tx) => {
  if (!tx) return false;
  const txType = String(tx.transactionType || '').toUpperCase().trim();
  if (['TOPUP', 'TOP_UP', 'WALLET_TOPUP', 'WALLET_TOP_UP'].includes(txType)) return true;
  const ref = String(tx.transactionRef || '').toUpperCase().trim();
  if (ref.startsWith('TOPUP-') || ref.startsWith('TOP_UP-') || ref.startsWith('WALLET_TOPUP')) return true;
  const desc = String(tx.description || '').toLowerCase();
  if (desc.includes('top-up') || desc.includes('topup')) return true;
  return false;
};

const isTournamentEventRecord = (ev) => {
  if (!ev) return false;
  return (
    String(ev.category || '').toUpperCase().includes('TOURNAMENT') ||
    String(ev.categoryLabel || '').toUpperCase().includes('TOURNAMENT')
  );
};

const maskPhone = (phone) => {
  const clean = String(phone || '').replace(/\D/g, '');
  if (clean.length < 7) return clean;
  return `${clean.slice(0, 3)}****${clean.slice(-4)}`;
};

const parsePaymentMethod = (rawMethod, fallbackRole = 'STUDENT') => {
  const v = String(rawMethod || '').toUpperCase().trim();
  if (!v) return fallbackRole === 'EXTERNAL_GUEST' ? 'CARD' : 'UNIVERSITY_CREDIT';
  if (
    v.includes('MOBILE_WALLET') ||
    v === 'MOBILE' ||
    v.includes('EWALLET') ||
    v.includes('E_WALLET') ||
    v.includes('VODAFONE') ||
    v.includes('ETISALAT') ||
    v.includes('ORANGE') ||
    v.includes('WE_PAY') ||
    v.includes('WE_CASH') ||
    v.includes('WEPAY') ||
    v.includes('WECASH') ||
    v.includes('INSTAPAY')
  ) {
    return 'MOBILE_WALLET';
  }
  if (v.includes('CASH')) return 'CASH';
  if (v.includes('CARD') || v.includes('VISA') || v.includes('PAYMOB') || v.includes('STRIPE')) {
    return 'CARD';
  }
  if (v.includes('FREE')) return 'FREE_VISIT';
  return 'UNIVERSITY_CREDIT';
};

const extractOfferCodeFromDescription = (desc) => {
  const text = String(desc || '');
  const m1 = /\bwith\s+code\s+([A-Z0-9_-]{3,30})\b/i.exec(text);
  if (m1) return m1[1].toUpperCase();
  const m2 = /\bcode\s*[:#-]?\s*([A-Z0-9_-]{3,30})\b/i.exec(text);
  if (m2) return m2[1].toUpperCase();
  return null;
};

const resolveOfferCode = (item) => {
  if (!item) return null;
  if (item.code && String(item.code).trim()) return String(item.code).trim().toUpperCase();
  const fromDesc = extractOfferCodeFromDescription(item.description);
  if (fromDesc) return fromDesc;
  const val = String(item.rewardValue || '').trim();
  if (val && !/^\d+(\.\d+)?%?$/.test(val) && /^[A-Z0-9_-]{3,30}$/i.test(val)) {
    return val.toUpperCase();
  }
  return null;
};

const parseDiscountPercent = (rawValue, fallback = 20) => {
  if (rawValue === undefined || rawValue === null || rawValue === '') return fallback;
  const num = Number(rawValue);
  if (Number.isFinite(num) && num >= 1 && num <= 100) return num;
  const match = String(rawValue).match(/\d+/);
  if (match) {
    const parsed = Number(match[0]);
    if (parsed >= 1 && parsed <= 100) return parsed;
  }
  return fallback;
};

const isOfferExpired = (expiresAt, now = new Date()) => {
  if (!expiresAt) return false;
  const str = String(expiresAt).trim();
  if (!str) return false;
  // YYYY-MM-DD counts until end of that day (Cairo)
  if (/^\d{4}-\d{2}-\d{2}$/.test(str)) {
    const { todayStr } = getCairoNowParts(now);
    return str < todayStr;
  }
  const dt = new Date(str);
  return !Number.isNaN(dt.getTime()) && dt.getTime() < now.getTime();
};

const audienceAllowsRole = (audience, role) => {
  const aud = String(audience || 'ALL').toUpperCase().trim();
  const r = String(role || 'STUDENT').toUpperCase().trim();
  if (aud === 'ALL' || !aud) return true;
  if (r === 'ADMIN') return true;
  if (aud === 'EXTERNAL') return r === 'EXTERNAL_GUEST';
  if (aud === 'INTERNAL') return r !== 'EXTERNAL_GUEST';
  return true;
};

const VALID_APPLIES_TO = ['ALL', 'BOOKING', 'PROGRAM', 'EVENT', 'TOURNAMENT'];

const APPLIES_TO_LABELS = {
  ALL: 'All Bookings, Programs, Events & Tournaments',
  BOOKING: 'Facility Bookings',
  PROGRAM: 'Training Programs',
  EVENT: 'Events',
  TOURNAMENT: 'Tournaments',
};

const normalizeAppliesTo = (val) => {
  const v = String(val || 'ALL').toUpperCase().trim();
  if (VALID_APPLIES_TO.includes(v)) return v;
  if (v.includes('TOURNAMENT')) return 'TOURNAMENT';
  if (v.includes('EVENT')) return 'EVENT';
  if (v.includes('PROGRAM') || v.includes('TRAINING')) return 'PROGRAM';
  if (v.includes('BOOK') || v.includes('FACILIT')) return 'BOOKING';
  return 'ALL';
};

const appliesToAllows = (offerAppliesTo, checkoutType) => {
  const scope = normalizeAppliesTo(offerAppliesTo);
  if (scope === 'ALL' || !checkoutType) return { allowed: true, scope };
  const target = normalizeAppliesTo(checkoutType);
  if (target === 'ALL') return { allowed: true, scope };
  if (scope === target) return { allowed: true, scope };
  return {
    allowed: false,
    scope,
    error: `This offer code is only valid for ${APPLIES_TO_LABELS[scope] || scope}.`,
  };
};

// Universal One-Time Promo Code Validation & Discount Engine (enforces expiry, audience, appliesTo scope & 1-use-per-member)
const validateAndResolveDiscount = async (prismaClient, { user, rawCode, subtotal, checkoutType = null }) => {
  const baseSubtotal = Math.max(0, Number(subtotal || 0));
  const cleaned = String(rawCode || '').trim().toUpperCase();

  if (!cleaned) {
    return {
      applied: false,
      code: null,
      discountPercent: 0,
      discountAmount: 0,
      finalTotal: Number(baseSubtotal.toFixed(2)),
      redemptionId: null,
      rewardItemId: null,
      fromUserGrant: false,
    };
  }

  if (!user || !user.id) {
    return { error: 'Please sign in to apply a discount code.', status: 401 };
  }

  const userId = Number(user.id);

  // 1. Fetch all user redemptions & active discount reward items
  const [userRedemptions, allDiscountItems] = await Promise.all([
    prismaClient.rewardRedemption.findMany({
      where: { userId },
      include: { rewardItem: true },
      orderBy: { redeemedAt: 'desc' },
    }),
    prismaClient.rewardItem.findMany({
      where: { rewardType: 'DISCOUNT_CODE' },
      orderBy: { createdAt: 'desc' },
    }),
  ]);

  // Match an existing RewardItem by code (case-insensitive)
  const matchedItem = allDiscountItems.find((item) => {
    const itemCode = resolveOfferCode(item);
    return itemCode && itemCode.toUpperCase() === cleaned;
  });

  // Match any existing redemption for this user by codeIssued OR rewardItemId
  const matchingRedemptions = userRedemptions.filter((r) => {
    const issued = String(r.codeIssued || '').trim().toUpperCase();
    const itemCode = resolveOfferCode(r.rewardItem);
    return (
      issued === cleaned ||
      (itemCode && itemCode === cleaned) ||
      (matchedItem && Number(r.rewardItemId) === Number(matchedItem.id))
    );
  });

  // Strictly One-Time Use Per Member: reject if ANY matching redemption is already used
  const alreadyUsedRedemption = matchingRedemptions.find((r) => Boolean(r.isUsed));
  if (alreadyUsedRedemption) {
    return {
      error: 'You have already used this discount code.',
      status: 409,
    };
  }

  // Case A: User has an UNUSED claimed RewardRedemption matching this code
  const unusedRedemption = matchingRedemptions.find((r) => !r.isUsed);
  if (unusedRedemption) {
    const item = unusedRedemption.rewardItem || matchedItem;
    const expiry = unusedRedemption.expiresAt || item?.expiresAt || null;
    if (isOfferExpired(expiry)) {
      return { error: 'This discount code has expired.', status: 400 };
    }
    if (item && !item.isActive) {
      return { error: 'This offer is no longer active.', status: 400 };
    }
    if (item && !audienceAllowsRole(item.audience, user.role)) {
      return { error: 'This discount code is not available for your account type.', status: 400 };
    }
    const offerScope = normalizeAppliesTo(unusedRedemption.appliesTo || item?.appliesTo || 'ALL');
    const scopeCheck = appliesToAllows(offerScope, checkoutType);
    if (!scopeCheck.allowed) {
      return { error: scopeCheck.error, status: 400 };
    }

    const discountPercent =
      unusedRedemption.discountPercent ||
      item?.discountPercent ||
      parseDiscountPercent(item?.rewardValue, 20);

    const discountAmount = Number(((baseSubtotal * discountPercent) / 100).toFixed(2));
    const finalTotal = Math.max(0, Number((baseSubtotal - discountAmount).toFixed(2)));

    return {
      applied: true,
      code: cleaned,
      appliesTo: offerScope,
      discountPercent,
      discountAmount,
      finalTotal,
      redemptionId: unusedRedemption.id,
      rewardItemId: unusedRedemption.rewardItemId,
      pointsCost: item?.pointsCost || 0,
      offerTitle: item?.title || 'Claimed Offer Discount',
      expiresAt: expiry,
      fromUserGrant: false,
    };
  }

  // Case B: Active, non-expired catalog offer matches this shared code & audience
  if (matchedItem) {
    if (!matchedItem.isActive) {
      return { error: 'This offer is no longer active.', status: 400 };
    }
    if (isOfferExpired(matchedItem.expiresAt)) {
      return { error: 'This discount code has expired.', status: 400 };
    }
    if (!audienceAllowsRole(matchedItem.audience, user.role)) {
      return { error: 'This discount code is not available for your account type.', status: 400 };
    }
    const offerScope = normalizeAppliesTo(matchedItem.appliesTo || 'ALL');
    const scopeCheck = appliesToAllows(offerScope, checkoutType);
    if (!scopeCheck.allowed) {
      return { error: scopeCheck.error, status: 400 };
    }

    const discountPercent =
      matchedItem.discountPercent || parseDiscountPercent(matchedItem.rewardValue, 20);
    const discountAmount = Number(((baseSubtotal * discountPercent) / 100).toFixed(2));
    const finalTotal = Math.max(0, Number((baseSubtotal - discountAmount).toFixed(2)));

    return {
      applied: true,
      code: cleaned,
      appliesTo: offerScope,
      discountPercent,
      discountAmount,
      finalTotal,
      redemptionId: null,
      rewardItemId: matchedItem.id,
      pointsCost: matchedItem.pointsCost || 0,
      offerTitle: matchedItem.title,
      expiresAt: matchedItem.expiresAt || null,
      fromUserGrant: false,
    };
  }

  // Case C: Legacy Admin-granted or Welcome-Back user.discountCode (applies to ALL)
  if (user.discountCode && String(user.discountCode).trim().toUpperCase() === cleaned) {
    const discountPercent = parseDiscountPercent(cleaned, 20);
    const discountAmount = Number(((baseSubtotal * discountPercent) / 100).toFixed(2));
    const finalTotal = Math.max(0, Number((baseSubtotal - discountAmount).toFixed(2)));

    return {
      applied: true,
      code: cleaned,
      appliesTo: 'ALL',
      discountPercent,
      discountAmount,
      finalTotal,
      redemptionId: null,
      rewardItemId: null,
      pointsCost: 0,
      offerTitle: 'Member Discount Code',
      expiresAt: null,
      fromUserGrant: true,
    };
  }

  return { error: 'Invalid or expired discount code.', status: 400 };
};

// Atomically mark redemption used inside checkout $transaction
const markDiscountUsed = async (tx, { userId, discountInfo }) => {
  if (!discountInfo || !discountInfo.applied) return;
  const now = new Date();

  if (discountInfo.redemptionId) {
    await tx.rewardRedemption.update({
      where: { id: Number(discountInfo.redemptionId) },
      data: {
        isUsed: true,
        usedAt: now,
      },
    });
  } else if (discountInfo.rewardItemId) {
    // Create a used RewardRedemption record so one-time-per-member enforcement is persisted in TiDB
    await tx.rewardRedemption.create({
      data: {
        userId: Number(userId),
        rewardItemId: Number(discountInfo.rewardItemId),
        pointsSpent: Number(discountInfo.pointsCost || 0),
        codeIssued: discountInfo.code,
        discountPercent: Number(discountInfo.discountPercent || 20),
        appliesTo: normalizeAppliesTo(discountInfo.appliesTo || 'ALL'),
        expiresAt: discountInfo.expiresAt || null,
        isUsed: true,
        usedAt: now,
      },
    });
  }
};

module.exports = {
  EUR_TO_EGP_RATE,
  STANDARD_SLOTS,
  FRIDAY_SLOTS,
  normalizeCampus,
  isEuroCampus,
  currencyForCampus,
  toEGP,
  getCairoNowParts,
  getWeekdayUTC,
  isFridayDate,
  getCanonicalSlotsForDate,
  isPrintCategory,
  isFreeFacility,
  resolveCanonicalCategory,
  NO_LOCATION_CATEGORIES,
  isExcludedFromBuildingFloorRoom,
  FACILITY_SUBCATEGORIES,
  normalizeSubCategoryName,
  getAllowedSubCategories,
  validateAndNormalizeSubCategory,
  validateStrictPhone,
  MOBILE_WALLET_PROVIDERS,
  normalizeMobileWalletProvider,
  inferMobileWalletProviderFromMethod,
  validateMobileWalletPhone,
  isTopUpTransaction,
  isTournamentEventRecord,
  maskPhone,
  parsePaymentMethod,
  extractOfferCodeFromDescription,
  resolveOfferCode,
  parseDiscountPercent,
  isOfferExpired,
  audienceAllowsRole,
  VALID_APPLIES_TO,
  APPLIES_TO_LABELS,
  normalizeAppliesTo,
  appliesToAllows,
  validateAndResolveDiscount,
  markDiscountUsed,
};
