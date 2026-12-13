/**
 * ============================================================================
 * TRIPLE G1D - MIDDLEWARE API BRIDGE (apiBridge.js)
 * ============================================================================
 * Purpose: Connects the HTML/CSS/JS Frontend folder to the Node/Express Backend
 * folder. If any URLs or variable names ever change between Frontend and
 * Backend, ONLY edit this file.
 * ============================================================================
 */

const TripleG1D_API = (() => {
  // 1. BACKEND SERVER URL (Change only here if port or domain changes)
  const BASE_URL = 'http://localhost:5000/api';

  // Ensure direct relative fetch('/api/admin/reports?...') calls from reports.js
  // seamlessly hit the backend server when running on a separate frontend dev port (e.g. Vite :5173).
  if (typeof window !== 'undefined' && typeof window.fetch === 'function' && !window.__tripleg1dFetchPatched) {
    const origFetch = window.fetch.bind(window);
    const backendOrigin = BASE_URL.replace(/\/api\/?$/, '');
    window.fetch = (input, init) => {
      if (
        typeof input === 'string' &&
        input.startsWith('/api/admin/reports') &&
        window.location?.origin !== backendOrigin
      ) {
        return origFetch(`${backendOrigin}${input}`, init);
      }
      return origFetch(input, init);
    };
    window.__tripleg1dFetchPatched = true;
  }

  // Keep track of the most recent 5-minute held booking so checkout() can
  // seamlessly finalize it even when only { facilityId, scheduleId, ... } is passed.
  let lastHeldBooking = null;

  // Short-lived handoff so PaymentModal can supply the selected mobileWalletProvider
  // even through page handlers that only forward mobileWalletPhone.
  let pendingMobileWallet = null;

  const setPendingMobileWallet = (provider, phone) => {
    pendingMobileWallet = provider
      ? {
        provider: String(provider).trim().toUpperCase(),
        phone: String(phone || '').replace(/\D/g, ''),
        at: Date.now(),
      }
      : null;
  };

  const clearPendingMobileWallet = () => {
    pendingMobileWallet = null;
  };

  const consumePendingMobileWalletProvider = (mobileWalletPhone) => {
    if (!pendingMobileWallet) return null;
    const fresh = Date.now() - pendingMobileWallet.at < 15000;
    const cleanPhone = String(mobileWalletPhone || '').replace(/\D/g, '');
    const matched = fresh && (!cleanPhone || !pendingMobileWallet.phone || pendingMobileWallet.phone === cleanPhone);
    const provider = matched ? pendingMobileWallet.provider : null;
    pendingMobileWallet = null;
    return provider;
  };

  // Helper: Normalize 1 or 2 schedule IDs from a single ID or an array [id1, id2]
  const normalizeScheduleIds = (val) => {
    const out = [];
    const push = (x) => {
      if (Array.isArray(x)) x.forEach(push);
      else if (x !== undefined && x !== null && x !== '') {
        const n = Number(x);
        if (Number.isInteger(n) && n > 0) out.push(n);
      }
    };
    push(val);
    return [...new Set(out)];
  };

  // 2. VALUE TRANSLATORS (Maps Frontend dropdown values -> Backend Enums)
  const translateCampus = (val) => {
    if (!val) return 'GIU';
    const v = String(val).toUpperCase().trim();
    if (v.includes('ULM')) return 'ULM';
    if (v.includes('BERLIN') || v.includes('GERMANY')) return 'BERLIN';
    if (v.includes('GIU') || v.includes('INTERNATIONAL')) return 'GIU';
    if (v.includes('GUC') || v.includes('CAIRO')) return 'GUC';
    return v;
  };

  const translateRole = (val) => {
    if (!val) return 'STUDENT';
    const v = String(val).toUpperCase().trim();
    if (v.includes('FACILITY')) return 'FACILITY_STAFF';
    if (v.includes('COACH') || v.includes('TRAINER')) return 'COACH';
    if (v.includes('STUDENT')) return 'STUDENT';
    if (v.includes('STAFF') || v.includes('FACULTY') || v.includes('DOCTOR')) return 'STAFF';
    if (v.includes('GUEST') || v.includes('OUTSIDER') || v.includes('EXTERNAL')) return 'EXTERNAL_GUEST';
    if (v.includes('ADMIN')) return 'ADMIN';
    return v;
  };

  const translatePaymentMethod = (val, userRole) => {
    if (!val) return userRole === 'EXTERNAL_GUEST' ? 'CARD' : 'UNIVERSITY_CREDIT';
    const v = String(val).toUpperCase().trim();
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
    if (v.includes('FREE')) return 'FREE_VISIT';
    if (v.includes('CASH')) return 'CASH';
    if (v.includes('CARD') || v.includes('VISA') || v.includes('PAYMOB') || v.includes('STRIPE')) {
      return 'CARD';
    }
    if (v.includes('WALLET') || v.includes('UNIVERSITY') || v.includes('CREDIT')) {
      return 'UNIVERSITY_CREDIT';
    }
    return v;
  };

  // Sync server-persisted TiDB offer redemptions into localStorage ledger without double-counting
  function syncServerRedemptionsToLedger(user, myRedemptions = []) {
    if (typeof localStorage === 'undefined' || !user?.id || !Array.isArray(myRedemptions)) return;
    try {
      const KEY = 'tripleg1d_points';
      const all = JSON.parse(localStorage.getItem(KEY)) || {};
      const userKey = String(user.id ?? user.universityId ?? user.email ?? 'guest');
      const ledger = { spent: 0, bonus: 0, claims: [], redemptions: [], ...(all[userKey] || {}) };
      let changed = false;

      for (const r of myRedemptions) {
        if (!r || !r.rewardItemId) continue;
        const rType = String(r.rewardItem?.rewardType || 'DISCOUNT_CODE').toUpperCase();
        if (rType !== 'DISCOUNT_CODE') continue;

        const offerIdStr = String(r.rewardItemId);
        const existingIdx = ledger.claims.findIndex((c) => String(c.offerId) === offerIdStr);
        if (existingIdx === -1) {
          ledger.claims.unshift({
            offerId: offerIdStr,
            title: r.title || r.rewardItem?.title || 'Offer',
            discountPercent: Number(r.discountPercent || r.rewardItem?.discountPercent || 20),
            pointsCost: Number(r.pointsSpent || r.rewardItem?.pointsCost || 0),
            expiresAt: r.expiresAt || r.rewardItem?.expiresAt || null,
            code: r.code || r.codeIssued || null,
            used: Boolean(r.isUsed || r.used),
            claimedAt: r.redeemedAt || r.claimedAt || new Date().toISOString(),
          });
          ledger.spent = Number(ledger.spent || 0) + Number(r.pointsSpent || 0);
          changed = true;
        } else {
          const prev = ledger.claims[existingIdx];
          const nextUsed = Boolean(r.isUsed || r.used || prev.used);
          const nextCode = r.code || r.codeIssued || prev.code;
          if (prev.used !== nextUsed || prev.code !== nextCode) {
            ledger.claims[existingIdx] = { ...prev, used: nextUsed, code: nextCode };
            changed = true;
          }
        }
      }

      if (changed) {
        all[userKey] = ledger;
        localStorage.setItem(KEY, JSON.stringify(all));
      }
    } catch {
      // ignore localStorage errors
    }
  }

  // 3. CENTRAL HTTP REQUEST HELPER (Automatically attaches JWT Token)
  async function request(endpoint, method = 'GET', body = null) {
    const token = localStorage.getItem('tripleg1d_token');
    const headers = { 'Content-Type': 'application/json' };
    if (token) headers['Authorization'] = `Bearer ${token}`;

    const config = { method, headers };
    if (body && method !== 'GET') {
      config.body = JSON.stringify(body);
    }

    const response = await fetch(`${BASE_URL}${endpoint}`, config);
    const data = await response.json().catch(() => ({}));

    if (!response.ok) {
      const err = new Error(data.error || data.message || `API Error (${response.status})`);
      err.status = response.status;
      err.data = data;
      throw err;
    }
    return data;
  }

  // 4. SESSION HELPERS (Saves & reads logged-in user in browser localStorage)
  function getToken() {
    return localStorage.getItem('tripleg1d_token');
  }

  function getCurrentUser() {
    try {
      const raw = localStorage.getItem('tripleg1d_user');
      return raw ? JSON.parse(raw) : null;
    } catch {
      return null;
    }
  }

  function saveSession(token, user) {
    if (token) localStorage.setItem('tripleg1d_token', token);
    if (user) localStorage.setItem('tripleg1d_user', JSON.stringify(user));
  }

  function logout() {
    localStorage.removeItem('tripleg1d_token');
    localStorage.removeItem('tripleg1d_user');
    lastHeldBooking = null;
  }

  // ==========================================================================
  // 5. EXPOSED FRONTEND FUNCTIONS
  // ==========================================================================
  return {
    BASE_URL,
    getToken,
    getCurrentUser,
    saveSession,
    logout,
    setPendingMobileWallet,
    clearPendingMobileWallet,

    // --- MODULE 2: AUTHENTICATION & PROFILE SETTINGS ---
    async register(formData) {
      const role = translateRole(formData.role || formData.userType);
      const idType = formData.idType || formData.documentType || null;
      const passportNumber = formData.passportNumber || formData.passport || null;
      const payload = {
        fullName: formData.fullName || formData.name || formData.username,
        email: formData.email,
        password: formData.password,
        role: role,
        campus: translateCampus(formData.campus || formData.university || formData.location),
        universityId: formData.universityId || formData.studentId || formData.uniId || null,
        faculty: formData.faculty || formData.department || null,
        phone: formData.phone || formData.mobile || formData.phoneNumber || null,
        ...(idType ? { idType } : {}),
        ...(passportNumber ? { passportNumber } : {}),
        nationalId: formData.nationalId || passportNumber || formData.idNumber || null,
      };
      const res = await request('/auth/register', 'POST', payload);
      if (res.token && res.user) {
        saveSession(res.token, res.user);
      }
      return res;
    },

    async login(emailOrObj, password) {
      const email = typeof emailOrObj === 'object' ? emailOrObj.email : emailOrObj;
      const pass = typeof emailOrObj === 'object' ? emailOrObj.password : password;
      const res = await request('/auth/login', 'POST', { email, password: pass });
      saveSession(res.token, res.user);
      return res;
    },

    async getMe() {
      const user = getCurrentUser();
      const uidQuery = user?.id ? `?userId=${user.id}` : '';
      const res = await request(`/auth/me${uidQuery}`, 'GET');
      if (res?.user) {
        saveSession(null, { ...(user || {}), ...res.user });
      }
      return res;
    },

    async updateProfile(profileData) {
      const user = getCurrentUser();
      const payload = {
        userId: user?.id,
        ...profileData,
      };
      if (payload.campus) payload.campus = translateCampus(payload.campus);
      const res = await request('/auth/profile', 'PATCH', payload);
      if (res?.user) {
        saveSession(null, { ...(user || {}), ...res.user });
      }
      return res;
    },

    async updateSettings(settingsData) {
      return await this.updateProfile(settingsData);
    },

    async changePassword(newPassword, currentPassword = null) {
      return await this.updateProfile({
        newPassword,
        ...(currentPassword ? { currentPassword } : {}),
      });
    },

    async topUpWallet(topUpData = {}) {
      const user = getCurrentUser();
      const payload = {
        userId: user?.id,
        amount: Number(topUpData.amount),
        cardHolderName: topUpData.cardHolderName || topUpData.holder || '',
        cardNumber: topUpData.cardNumber || topUpData.number || '',
        expiry: topUpData.expiry || '',
        cvv: topUpData.cvv || '',
      };
      const res = await request('/wallet/topup', 'POST', payload);
      if (user && (res?.user || res?.universityCredit !== undefined)) {
        const nextCredit = res?.user?.universityCredit ?? res?.universityCredit;
        saveSession(null, {
          ...user,
          ...(res.user || {}),
          universityCredit: Number(nextCredit),
        });
      }
      return res;
    },

    async getWalletTransactions(userId = null) {
      const user = getCurrentUser();
      const uid = Number(userId || user?.id || 0);
      if (!uid) return { count: 0, data: [] };
      return await request(`/wallet/transactions?userId=${uid}`, 'GET');
    },

    // --- MODULE 1: FACILITIES & VENUE STATES ---
    async getFacilities(campus = '', lang = 'en', subCategory = '') {
      const params = new URLSearchParams();
      if (campus && typeof campus === 'object') {
        if (campus.campus && campus.campus !== 'ALL') params.append('campus', translateCampus(campus.campus));
        if (campus.category && campus.category !== 'ALL') params.append('category', campus.category);
        const sub = campus.subCategory || campus.subcategory;
        if (sub && sub !== 'ALL') params.append('subCategory', sub);
        if (campus.lang) params.append('lang', campus.lang);
      } else {
        if (campus && campus !== 'ALL') params.append('campus', translateCampus(campus));
        if (lang) params.append('lang', lang);
        if (subCategory && subCategory !== 'ALL') params.append('subCategory', subCategory);
      }
      const query = params.toString() ? `?${params.toString()}` : '';
      return await request(`/public/facilities${query}`, 'GET');
    },

    async getFacilitySubcategories() {
      return await request('/public/facility-subcategories', 'GET');
    },

    async createFacility(facilityData) {
      const photo = facilityData.imageUrl || facilityData.image || facilityData.photo || null;
      const subCategory =
        facilityData.subCategory !== undefined
          ? facilityData.subCategory
          : facilityData.subcategory;
      return await request('/public/facilities', 'POST', {
        ...facilityData,
        campus: translateCampus(facilityData.campus),
        ...(subCategory !== undefined ? { subCategory } : {}),
        ...(photo ? { imageUrl: photo, image: photo } : {}),
      });
    },

    async updateFacility(facilityId, facilityData = {}) {
      const id = typeof facilityId === 'object' && facilityId !== null ? facilityId.id : facilityId;
      const payload = { ...facilityData };
      if (payload.campus) payload.campus = translateCampus(payload.campus);
      if (payload.subcategory !== undefined && payload.subCategory === undefined) {
        payload.subCategory = payload.subcategory;
      }
      if (payload.image !== undefined && payload.imageUrl === undefined) {
        payload.imageUrl = payload.image;
      }
      return await request(`/public/facilities/${id}`, 'PATCH', payload);
    },

    async editFacility(facilityId, facilityData = {}) {
      return await this.updateFacility(facilityId, facilityData);
    },

    async deleteFacility(facilityId) {
      const id = typeof facilityId === 'object' && facilityId !== null ? facilityId.id : facilityId;
      return await request(`/public/facilities/${id}`, 'DELETE');
    },

    async updateVenueState(facilityId, venueState, announcement = '') {
      return await request(`/public/facilities/${facilityId}/state`, 'PATCH', {
        venueState: String(venueState).toUpperCase(),
        announcement,
      });
    },

    // --- MODULE 3: SCHEDULES, TOURNAMENTS & WAITLIST ---
    async getSchedules(facilityId, dateStr) {
      const query = dateStr ? `?date=${dateStr}` : '';
      const res = await request(`/schedules/${facilityId}${query}`, 'GET');
      const list = Array.isArray(res) ? res : (res?.schedules || res?.data || []);
      return {
        ...res,
        schedules: list,
        data: list,
      };
    },

    async addScheduleSlot(slotData) {
      return await request('/schedules/admin/add', 'POST', slotData);
    },

    async joinWaitlist(scheduleId, userId = null) {
      const user = getCurrentUser();
      return await request('/schedules/waitlist', 'POST', {
        userId: Number(userId || user?.id),
        scheduleId: Number(scheduleId),
      });
    },

    async blockTournament(data) {
      return await request('/schedules/admin/tournament-block', 'POST', {
        facilityId: Number(data.facilityId || data.courtId),
        startDate: data.startDate,
        endDate: data.endDate,
        blockReason: data.blockReason || data.reason || 'University Tournament',
      });
    },

    // --- MODULE 4: 5-MIN SLOT HOLD (1 OR 2 SLOTS), CHECKOUT, RESCHEDULE, HISTORY & CANCEL ---
    async holdSlot(facilityId, scheduleIdOrIds, userId = null) {
      const user = getCurrentUser();
      const isObj = typeof facilityId === 'object' && facilityId !== null;
      const fid = Number(isObj ? (facilityId.facilityId || facilityId.courtId) : facilityId);
      const rawSchedules = isObj
        ? (facilityId.scheduleIds ?? facilityId.scheduleId ?? facilityId.slotIds ?? facilityId.slotId)
        : scheduleIdOrIds;
      const scheduleIds = normalizeScheduleIds(rawSchedules);
      const uid = Number((isObj ? facilityId.userId : userId) || user?.id);

      const res = await request('/bookings/hold', 'POST', {
        userId: uid,
        facilityId: fid,
        scheduleId: scheduleIds[0],
        scheduleIds,
      });

      if (res?.data?.id) {
        lastHeldBooking = {
          bookingId: Number(res.data.id),
          facilityId: fid,
          scheduleId: scheduleIds[0],
          scheduleIds,
        };
      }
      return res;
    },

    async releaseHold(bookingId = null, options = {}) {
      const user = getCurrentUser();
      const id = Number(
        typeof bookingId === 'object' && bookingId !== null
          ? bookingId.id
          : (bookingId || lastHeldBooking?.bookingId || 0)
      );
      if (!id) return { released: false };
      if (lastHeldBooking && Number(lastHeldBooking.bookingId) === id) {
        lastHeldBooking = null;
      }

      // Use keepalive POST on page unload/unmount so browser delivers it reliably
      if (options?.keepalive && typeof fetch === 'function') {
        const token = localStorage.getItem('tripleg1d_token');
        const headers = { 'Content-Type': 'application/json' };
        if (token) headers['Authorization'] = `Bearer ${token}`;
        return fetch(`${BASE_URL}/bookings/hold/${id}/release`, {
          method: 'POST',
          headers,
          body: JSON.stringify({ userId: user?.id }),
          keepalive: true,
        }).then((r) => r.json().catch(() => ({ released: true }))).catch(() => ({ released: false }));
      }

      return await request(`/bookings/hold/${id}/release`, 'POST', {
        userId: user?.id,
      });
    },

    async checkout(bookingData = {}) {
      const user = getCurrentUser();
      const uid = Number(bookingData.userId || user?.id);
      const role = user?.role || 'STUDENT';
      const fid = Number(bookingData.facilityId || bookingData.courtId || lastHeldBooking?.facilityId);

      const rawSchedules =
        bookingData.scheduleIds ??
        bookingData.scheduleId ??
        bookingData.slotIds ??
        bookingData.slotId ??
        lastHeldBooking?.scheduleIds ??
        lastHeldBooking?.scheduleId;
      const scheduleIds = normalizeScheduleIds(rawSchedules);
      const firstSid = scheduleIds[0];

      const matchesHeld =
        lastHeldBooking &&
        (lastHeldBooking.scheduleId === firstSid ||
          (Array.isArray(lastHeldBooking.scheduleIds) &&
            lastHeldBooking.scheduleIds.length === scheduleIds.length &&
            lastHeldBooking.scheduleIds.every((id) => scheduleIds.includes(id))));

      const bid = bookingData.bookingId
        ? Number(bookingData.bookingId)
        : matchesHeld
          ? Number(lastHeldBooking.bookingId)
          : undefined;

      const paymentMethod = translatePaymentMethod(
        bookingData.paymentMethod || bookingData.paymentGateway || bookingData.payment,
        role
      );
      const paymentGateway = paymentMethod;
      const mobileWalletPhone =
        bookingData.mobileWalletPhone ||
        bookingData.walletPhone ||
        bookingData.mobileNumber ||
        bookingData.phone ||
        bookingData.details?.mobileWalletPhone ||
        bookingData.details?.phone ||
        bookingData.details?.mobile ||
        bookingData.details?.walletPhone ||
        null;
      const mobileWalletProvider =
        bookingData.mobileWalletProvider ||
        bookingData.walletProvider ||
        bookingData.provider ||
        bookingData.details?.mobileWalletProvider ||
        bookingData.details?.provider ||
        (paymentMethod === 'MOBILE_WALLET' ? consumePendingMobileWalletProvider(mobileWalletPhone) : null) ||
        null;

      const payload = {
        userId: uid,
        facilityId: fid,
        scheduleId: firstSid,
        scheduleIds,
        ...(bid ? { bookingId: bid } : {}),
        paymentMethod,
        paymentGateway,
        cardLast4: bookingData.cardLast4 || bookingData.details?.last4 || null,
        mobileWalletPhone,
        ...(mobileWalletProvider ? { mobileWalletProvider } : {}),
        discountCode: bookingData.discountCode || bookingData.promoCode || null,
      };

      const res = await request('/bookings/checkout', 'POST', payload);
      lastHeldBooking = null;

      // Sync updated wallet balance & cleared discountCode in localStorage
      if (user && res?.user) {
        saveSession(null, { ...user, ...res.user });
      } else if (user && res?.data?.user) {
        saveSession(null, { ...user, ...res.data.user });
      } else {
        const breakdown = res?.data?.pricingBreakdown;
        if (user && breakdown && breakdown.gatewayUsed === 'UNIVERSITY_CREDIT') {
          const deducted = Number(breakdown.totalAmount || 0);
          const currentCredit = Number(user.universityCredit || 0);
          const updatedUser = {
            ...user,
            universityCredit: Math.max(0, Number((currentCredit - deducted).toFixed(2))),
            penaltyFee: 0,
            discountCode: null,
          };
          saveSession(null, updatedUser);
        }
      }

      return res;
    },

    async rescheduleBooking(bookingId, scheduleIdOrData) {
      const user = getCurrentUser();
      const id = typeof bookingId === 'object' && bookingId !== null ? bookingId.id : bookingId;
      const isArrayArg = Array.isArray(scheduleIdOrData);
      const isObj = !isArrayArg && typeof scheduleIdOrData === 'object' && scheduleIdOrData !== null;

      let payload;
      if (isArrayArg) {
        const scheduleIds = normalizeScheduleIds(scheduleIdOrData);
        payload = {
          userId: user?.id,
          scheduleId: scheduleIds[0],
          scheduleIds,
        };
      } else if (isObj) {
        const scheduleIds = normalizeScheduleIds(
          scheduleIdOrData.scheduleIds ?? scheduleIdOrData.scheduleId ?? scheduleIdOrData.id
        );
        payload = {
          userId: user?.id,
          ...scheduleIdOrData,
          ...(scheduleIds.length > 0 ? { scheduleId: scheduleIds[0], scheduleIds } : {}),
        };
      } else {
        const sid = Number(scheduleIdOrData);
        payload = {
          userId: user?.id,
          scheduleId: sid,
          scheduleIds: sid ? [sid] : [],
        };
      }
      return await request(`/bookings/${id}/reschedule`, 'PATCH', payload);
    },

    async getMyBookings(userId = null) {
      const user = getCurrentUser();
      const uid = Number(userId || user?.id);
      return await request(`/bookings/my-bookings?userId=${uid}`, 'GET');
    },

    async cancelBooking(bookingId) {
      const id = typeof bookingId === 'object' && bookingId !== null ? bookingId.id : bookingId;
      const res = await request(`/bookings/${id}/cancel`, 'DELETE');
      const user = getCurrentUser();
      if (user && res?.user) {
        saveSession(null, { ...user, ...res.user });
      }
      return res;
    },

    // --- MODULE 5: QR CODE TICKET, CHECK-IN, SOS, TASKS, ANALYTICS & REPORTS ---
    async getTicketQR(bookingId) {
      const id = typeof bookingId === 'object' && bookingId !== null ? bookingId.id : bookingId;
      const res = await request(`/bookings/ticket/${id}`, 'GET');
      const qrCodeImage = res.qrCodeImage || res.qrCode || null;
      return {
        ...res,
        qrCode: qrCodeImage,
        qrCodeImage,
      };
    },

    async checkInQR(bookingId, qrPayload) {
      return await request('/bookings/check-in', 'POST', {
        bookingId: Number(bookingId),
        qrPayload,
      });
    },

    async triggerSOS(facilityId, bookingId, issueDescription) {
      return await request('/operations/sos', 'POST', {
        facilityId: facilityId ? Number(facilityId) : null,
        bookingId: bookingId ? Number(bookingId) : null,
        description: issueDescription || 'Emergency assistance requested on court',
        issueDescription: issueDescription || 'Emergency assistance requested on court',
      });
    },

    async createStaffTask(taskData) {
      return await request('/operations/tasks', 'POST', taskData);
    },

    async resolveStaffTask(taskId) {
      return await request(`/operations/tasks/${taskId}/resolve`, 'PATCH');
    },

    async getAnalytics() {
      return await request('/operations/analytics', 'GET');
    },

    async getAdminReports(filters = {}) {
      const params = new URLSearchParams();
      if (filters.campus) {
        params.append(
          'campus',
          String(filters.campus).toUpperCase() === 'ALL' ? 'ALL' : translateCampus(filters.campus)
        );
      }
      const fmtDate = (d) => {
        if (!d) return '';
        if (d instanceof Date) {
          const pad = (n) => String(n).padStart(2, '0');
          return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
        }
        return String(d).slice(0, 10);
      };
      if (filters.from) params.append('from', fmtDate(filters.from));
      if (filters.to) params.append('to', fmtDate(filters.to));
      if (filters.period !== undefined) params.append('period', String(filters.period));
      if (filters.month !== undefined) params.append('month', String(filters.month));
      if (filters.year !== undefined) params.append('year', String(filters.year));
      const query = params.toString() ? `?${params.toString()}` : '';
      return await request(`/admin/reports${query}`, 'GET');
    },

    async getReports(filters = {}) {
      return await this.getAdminReports(filters);
    },

    async fetchReport(filters = {}) {
      return await this.getAdminReports(filters);
    },

    async getAllBookings() {
      return await request('/operations/bookings', 'GET');
    },

    async getAllUsers() {
      return await request('/admin/users', 'GET');
    },

    async updateUserAdmin(userId, data) {
      return await request(`/admin/users/${userId}`, 'PATCH', data);
    },

    // --- MODULE 6: TRAINING PROGRAMS, DUAL PRICING, ENROLLED STUDENTS & COACH DASHBOARD ---
    async getPrograms(filters = {}) {
      const user = getCurrentUser();
      const params = new URLSearchParams();
      if (user?.id) params.append('userId', user.id);
      if (user?.role) params.append('role', user.role);
      if (filters.university && filters.university !== 'ALL') params.append('university', translateCampus(filters.university));
      if (filters.campus && filters.campus !== 'ALL') params.append('campus', translateCampus(filters.campus));
      if (filters.category && filters.category !== 'ALL') params.append('category', filters.category);
      const query = params.toString() ? `?${params.toString()}` : '';
      return await request(`/programs${query}`, 'GET');
    },

    async getProgramById(programId) {
      const user = getCurrentUser();
      const id = typeof programId === 'object' && programId !== null ? programId.id : programId;
      const params = new URLSearchParams();
      if (user?.id) params.append('userId', user.id);
      if (user?.role) params.append('role', user.role);
      const query = params.toString() ? `?${params.toString()}` : '';
      return await request(`/programs/${id}${query}`, 'GET');
    },

    async getCoachPrograms(userId = null) {
      const user = getCurrentUser();
      const uid = userId || user?.id;
      const params = new URLSearchParams();
      if (uid) params.append('userId', uid);
      if (user?.role) params.append('role', user.role);
      const query = params.toString() ? `?${params.toString()}` : '';
      return await request(`/programs/coach${query}`, 'GET');
    },

    async getEnrolledPrograms(userId = null) {
      const user = getCurrentUser();
      const uid = userId || user?.id;
      const params = new URLSearchParams();
      if (uid) params.append('userId', uid);
      if (user?.role) params.append('role', user.role);
      const query = params.toString() ? `?${params.toString()}` : '';
      return await request(`/programs/enrolled${query}`, 'GET');
    },

    async getProgramStudents(programId) {
      const user = getCurrentUser();
      const id = typeof programId === 'object' && programId !== null ? programId.id : programId;
      const params = new URLSearchParams();
      if (user?.id) params.append('userId', user.id);
      if (user?.role) params.append('role', user.role);
      const query = params.toString() ? `?${params.toString()}` : '';
      return await request(`/programs/${id}/students${query}`, 'GET');
    },

    async getProgramEnrollments(programId) {
      return await this.getProgramStudents(programId);
    },

    async getEnrolledStudents(programId) {
      return await this.getProgramStudents(programId);
    },

    async createProgram(programData) {
      const user = getCurrentUser();
      const studentPrice = Number(programData.cost ?? programData.studentCost ?? programData.studentPrice ?? 0);
      const externalPrice = Number(programData.externalCost ?? programData.externalPrice ?? studentPrice);
      return await request('/programs', 'POST', {
        ...programData,
        university: translateCampus(programData.university || programData.campus || 'GIU'),
        cost: studentPrice,
        studentPrice,
        externalCost: externalPrice,
        externalPrice,
        coachId: programData.coachId || user?.id || null,
        coachName: programData.coachName || user?.fullName || user?.name || 'Campus Coach',
      });
    },

    async deleteProgram(programId) {
      const id = typeof programId === 'object' && programId !== null ? programId.id : programId;
      return await request(`/programs/${id}`, 'DELETE');
    },

    async enrollProgram(programId, paymentMethod = null, discountCode = null, extra = {}) {
      const user = getCurrentUser();
      const translatedMethod = paymentMethod ? translatePaymentMethod(paymentMethod, user?.role) : null;
      const mobileWalletPhone =
        extra?.mobileWalletPhone || extra?.walletPhone || extra?.phone || null;
      const mobileWalletProvider =
        extra?.mobileWalletProvider ||
        extra?.walletProvider ||
        extra?.provider ||
        (translatedMethod === 'MOBILE_WALLET' ? consumePendingMobileWalletProvider(mobileWalletPhone) : null) ||
        null;

      const res = await request(`/programs/${programId}/enroll`, 'POST', {
        userId: user?.id,
        role: user?.role,
        paymentMethod: translatedMethod,
        discountCode,
        ...(mobileWalletPhone ? { mobileWalletPhone } : {}),
        ...(mobileWalletProvider ? { mobileWalletProvider } : {}),
      });
      if (user && res?.user) {
        saveSession(null, {
          ...user,
          ...res.user,
          enrolledPrograms: Number(user.enrolledPrograms || 0) + 1,
        });
      }
      return res;
    },

    async unenrollProgram(programId) {
      const user = getCurrentUser();
      const res = await request(`/programs/${programId}/enroll?userId=${user?.id || ''}`, 'DELETE');
      if (user && res?.user) {
        saveSession(null, {
          ...user,
          ...res.user,
          enrolledPrograms: Math.max(0, Number(user.enrolledPrograms || 1) - 1),
        });
      }
      return res;
    },

    // --- MODULE 7: CAMPUS EVENTS & TOURNAMENTS ---
    async getEvents(filters = {}) {
      const user = getCurrentUser();
      const params = new URLSearchParams();
      if (user?.id) params.append('userId', user.id);
      if (user?.role) params.append('role', user.role);
      if (filters.campus && filters.campus !== 'ALL') params.append('campus', translateCampus(filters.campus));
      if (filters.category && filters.category !== 'ALL') params.append('category', filters.category);
      if (filters.status && filters.status !== 'ALL') params.append('status', filters.status);
      if (filters.type && filters.type !== 'ALL') params.append('type', filters.type);
      if (filters.kind && filters.kind !== 'ALL') params.append('kind', filters.kind);
      if (filters.isTournament !== undefined) params.append('isTournament', String(filters.isTournament));
      const query = params.toString() ? `?${params.toString()}` : '';
      return await request(`/events${query}`, 'GET');
    },

    async getTournaments(filters = {}) {
      return await this.getEvents({ ...filters, isTournament: true, type: 'TOURNAMENT' });
    },

    async getEventById(eventId) {
      const user = getCurrentUser();
      const id = typeof eventId === 'object' && eventId !== null ? eventId.id : eventId;
      const params = new URLSearchParams();
      if (user?.id) params.append('userId', user.id);
      if (user?.role) params.append('role', user.role);
      const query = params.toString() ? `?${params.toString()}` : '';
      return await request(`/events/${id}${query}`, 'GET');
    },

    async createEvent(eventData) {
      return await request('/events', 'POST', {
        ...eventData,
        campus: translateCampus(eventData.campus),
      });
    },

    async createTournament(tournamentData) {
      return await request('/events', 'POST', {
        ...tournamentData,
        category: 'TOURNAMENT',
        isTournament: true,
        campus: translateCampus(tournamentData.campus),
      });
    },

    async updateEvent(eventId, eventData = {}) {
      const id = typeof eventId === 'object' && eventId !== null ? eventId.id : eventId;
      const payload = { ...eventData };
      if (payload.campus) payload.campus = translateCampus(payload.campus);
      return await request(`/events/${id}`, 'PATCH', payload);
    },

    async editEvent(eventId, eventData = {}) {
      return await this.updateEvent(eventId, eventData);
    },

    async updateTournament(tournamentId, tournamentData = {}) {
      return await this.updateEvent(tournamentId, { ...tournamentData, category: 'TOURNAMENT', isTournament: true });
    },

    async toggleEventStatus(eventId, nextStatus = null) {
      const id = typeof eventId === 'object' && eventId !== null ? eventId.id : eventId;
      return await request(`/events/${id}/status`, 'PATCH', nextStatus ? { status: nextStatus } : {});
    },

    async updateEventStatus(eventId, status) {
      return await this.toggleEventStatus(eventId, status);
    },

    async registerEvent(eventId, teamNameOrPayment = '', discountCode = null, extra = {}) {
      const user = getCurrentUser();
      const rawArg = String(teamNameOrPayment || '').trim();
      const isPaymentToken = [
        'UNIVERSITY_CREDIT', 'WALLET', 'CARD', 'VISA', 'PAYMOB_CARD', 'PAYMOB',
        'STRIPE', 'MOBILE_WALLET', 'MOBILE', 'EWALLET', 'INSTAPAY', 'CASH', 'FREE_VISIT',
      ].includes(rawArg.toUpperCase());
      const mobileWalletPhone =
        extra?.mobileWalletPhone || extra?.walletPhone || extra?.phone || null;
      const resolvedPaymentMethod = isPaymentToken ? translatePaymentMethod(rawArg, user?.role) : undefined;
      const mobileWalletProvider =
        extra?.mobileWalletProvider ||
        extra?.walletProvider ||
        extra?.provider ||
        (resolvedPaymentMethod === 'MOBILE_WALLET' ? consumePendingMobileWalletProvider(mobileWalletPhone) : null) ||
        null;

      const res = await request(`/events/${eventId}/register`, 'POST', {
        userId: user?.id,
        role: user?.role,
        teamName: isPaymentToken ? null : rawArg,
        paymentMethod: resolvedPaymentMethod,
        discountCode,
        ...(mobileWalletPhone ? { mobileWalletPhone } : {}),
        ...(mobileWalletProvider ? { mobileWalletProvider } : {}),
      });
      if (user && res?.user) {
        saveSession(null, { ...user, ...res.user });
      }
      return res;
    },

    async unregisterEvent(eventId) {
      const user = getCurrentUser();
      const res = await request(`/events/${eventId}/register?userId=${user?.id || ''}`, 'DELETE');
      if (user && res?.user) {
        saveSession(null, { ...user, ...res.user });
      }
      return res;
    },

    async deleteEvent(eventId) {
      const id = typeof eventId === 'object' && eventId !== null ? eventId.id : eventId;
      return await request(`/events/${id}`, 'DELETE');
    },

    async deleteTournament(tournamentId) {
      return await this.deleteEvent(tournamentId);
    },

    // --- MODULE 8: REWARDS CATALOG, PERSISTENT OFFERS & PROMO CODE ENGINE ---
    async getRewards(userId = null) {
      const user = getCurrentUser();
      const uid = userId || user?.id;
      const query = uid ? `?userId=${uid}` : '';
      const res = await request(`/rewards${query}`, 'GET');
      if (user && res?.myRedemptions) {
        syncServerRedemptionsToLedger(user, res.myRedemptions);
      }
      return res;
    },

    async getOffers(userId = null) {
      return await this.getRewards(userId);
    },

    async getMyOffers(userId = null) {
      const user = getCurrentUser();
      const uid = userId || user?.id;
      const query = uid ? `?userId=${uid}` : '';
      return await request(`/offers/my${query}`, 'GET');
    },

    async redeemReward(rewardItemId) {
      const user = getCurrentUser();
      const id = typeof rewardItemId === 'object' && rewardItemId !== null ? rewardItemId.id : rewardItemId;
      const res = await request('/rewards/redeem', 'POST', {
        userId: user?.id,
        rewardItemId: Number(id),
      });
      if (user && res?.user) {
        saveSession(null, { ...user, ...res.user });
      }
      if (user && res?.redemption) {
        syncServerRedemptionsToLedger(user, [res.redemption]);
      }
      return res;
    },

    async claimOffer(offerId) {
      return await this.redeemReward(offerId);
    },

    async validateDiscountCode(code, amount = 100, checkoutType = null) {
      const user = getCurrentUser();
      const payload = typeof code === 'object' && code !== null
        ? { userId: user?.id, ...code }
        : {
          userId: user?.id,
          code: String(code || '').trim(),
          amount: Number(amount || 0),
          ...(checkoutType ? { checkoutType } : {}),
        };
      return await request('/rewards/validate-code', 'POST', payload);
    },

    async validatePromoCode(code, amount = 100, checkoutType = null) {
      return await this.validateDiscountCode(code, amount, checkoutType);
    },

    async validateOfferCode(code, amount = 100, checkoutType = null) {
      return await this.validateDiscountCode(code, amount, checkoutType);
    },

    async createRewardItem(itemData) {
      return await request('/rewards/items', 'POST', itemData);
    },

    async updateRewardItem(itemId, itemData) {
      return await request(`/rewards/items/${itemId}`, 'PATCH', itemData);
    },

    async deleteRewardItem(itemId) {
      return await request(`/rewards/items/${itemId}`, 'DELETE');
    },

    async grantReward(grantData) {
      return await request('/rewards/grant', 'POST', grantData);
    },
  };
})();

// Expose globally for HTML <script> tags
if (typeof window !== 'undefined') {
  window.TripleG1D_API = TripleG1D_API;
}