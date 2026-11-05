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

  // 2. VALUE TRANSLATORS (Maps Frontend dropdown values -> Backend Enums)
  const translateCampus = (val) => {
    if (!val) return 'GIU';
    const v = String(val).toUpperCase().trim();
    if (v.includes('GIU') || v.includes('INTERNATIONAL')) return 'GIU';
    if (v.includes('GUC') || v.includes('CAIRO')) return 'GUC';
    if (v.includes('BERLIN') || v.includes('GERMANY')) return 'BERLIN';
    return v;
  };

  const translateRole = (val) => {
    if (!val) return 'STUDENT';
    const v = String(val).toUpperCase().trim();
    if (v.includes('STUDENT')) return 'STUDENT';
    if (v.includes('STAFF') || v.includes('FACULTY') || v.includes('DOCTOR')) return 'STAFF';
    if (v.includes('GUEST') || v.includes('OUTSIDER') || v.includes('EXTERNAL')) return 'EXTERNAL_GUEST';
    if (v.includes('ADMIN')) return 'ADMIN';
    return v;
  };

  const translatePaymentMethod = (val, userRole) => {
    if (!val) return userRole === 'EXTERNAL_GUEST' ? 'PAYMOB_CARD' : 'UNIVERSITY_CREDIT';
    const v = String(val).toUpperCase().trim();
    if (v.includes('WALLET') || v.includes('UNIVERSITY') || v.includes('CREDIT_BALANCE')) {
      return 'UNIVERSITY_CREDIT';
    }
    if (v.includes('INSTAPAY')) return 'INSTAPAY';
    if (v.includes('STRIPE')) return 'STRIPE';
    if (v.includes('TELDA') || v.includes('CARD') || v.includes('PAYMOB')) return 'PAYMOB_CARD';
    return v;
  };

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
    const data = await response.json();

    if (!response.ok) {
      throw new Error(data.error || data.message || `API Error (${response.status})`);
    }
    return data;
  }

  // 4. SESSION HELPERS (Saves & reads logged-in user in browser localStorage)
  function getCurrentUser() {
    const raw = localStorage.getItem('tripleg1d_user');
    return raw ? JSON.parse(raw) : null;
  }

  function saveSession(token, user) {
    if (token) localStorage.setItem('tripleg1d_token', token);
    if (user) localStorage.setItem('tripleg1d_user', JSON.stringify(user));
  }

  function logout() {
    localStorage.removeItem('tripleg1d_token');
    localStorage.removeItem('tripleg1d_user');
  }

  // ==========================================================================
  // 5. EXPOSED FRONTEND FUNCTIONS (Jana calls these in her JS)
  // ==========================================================================
  return {
    BASE_URL,
    getCurrentUser,
    logout,

    // --- MODULE 2: AUTHENTICATION ---
    async register(formData) {
      const role = translateRole(formData.role || formData.userType);
      const payload = {
        fullName: formData.fullName || formData.name || formData.username,
        email: formData.email,
        password: formData.password,
        role: role,
        campus: translateCampus(formData.campus || formData.university || formData.location),
        universityId: formData.universityId || formData.studentId || formData.uniId || null,
        faculty: formData.faculty || formData.department || null,
        phone: formData.phone || formData.mobile || formData.phoneNumber || null,
        nationalId: formData.nationalId || formData.passport || formData.idNumber || null,
      };
      return await request('/auth/register', 'POST', payload);
    },

    async login(email, password) {
      const res = await request('/auth/login', 'POST', { email, password });
      saveSession(res.token, res.user);
      return res;
    },

    // --- MODULE 1: FACILITIES & VENUE STATES ---
    async getFacilities(campus = '', lang = 'en') {
      const params = new URLSearchParams();
      if (campus && campus !== 'ALL') params.append('campus', translateCampus(campus));
      if (lang) params.append('lang', lang);
      const query = params.toString() ? `?${params.toString()}` : '';
      return await request(`/public/facilities${query}`, 'GET');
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
      return await request(`/schedules/${facilityId}${query}`, 'GET');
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

    // --- MODULE 4: 5-MIN SLOT HOLD, CHECKOUT, HISTORY & CANCEL ---
    async holdSlot(facilityId, scheduleId, userId = null) {
      const user = getCurrentUser();
      return await request('/bookings/hold', 'POST', {
        userId: Number(userId || user?.id),
        facilityId: Number(facilityId),
        scheduleId: Number(scheduleId),
      });
    },

    async checkout(bookingData) {
      const user = getCurrentUser();
      const uid = Number(bookingData.userId || user?.id);
      const role = user?.role || 'STUDENT';
      const payload = {
        userId: uid,
        facilityId: Number(bookingData.facilityId || bookingData.courtId),
        scheduleId: Number(bookingData.scheduleId || bookingData.slotId),
        paymentMethod: translatePaymentMethod(bookingData.paymentMethod || bookingData.payment, role),
        discountCode: bookingData.discountCode || bookingData.promoCode || null,
      };
      return await request('/bookings/checkout', 'POST', payload);
    },

    async getMyBookings(userId = null) {
      const user = getCurrentUser();
      const uid = Number(userId || user?.id);
      return await request(`/bookings/my-bookings?userId=${uid}`, 'GET');
    },

    async cancelBooking(bookingId) {
      return await request(`/bookings/${bookingId}/cancel`, 'DELETE');
    },

    // --- MODULE 5: QR CODE TICKET, CHECK-IN, SOS & ANALYTICS ---
    async getTicketQR(bookingId) {
      return await request(`/bookings/ticket/${bookingId}`, 'GET');
    },

    async checkInQR(bookingId, qrPayload) {
      return await request('/bookings/check-in', 'POST', {
        bookingId: Number(bookingId),
        qrPayload,
      });
    },

    async triggerSOS(facilityId, bookingId, issueDescription) {
      return await request('/operations/sos', 'POST', {
        facilityId: Number(facilityId),
        bookingId: bookingId ? Number(bookingId) : null,
        issueDescription: issueDescription || 'Emergency assistance requested on court',
      });
    },

    async getAnalytics() {
      return await request('/operations/analytics', 'GET');
    },
  };
})();

// Expose globally for HTML <script> tags
window.TripleG1D_API = TripleG1D_API;