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

  // Keep track of the most recent 5-minute held booking so checkout() can
  // seamlessly finalize it even when only { facilityId, scheduleId, ... } is passed.
  let lastHeldBooking = null;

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
    if (v.includes('CASH')) return 'CASH';
    if (v.includes('CARD') || v.includes('VISA') || v.includes('PAYMOB') || v.includes('STRIPE')) {
      return 'CARD';
    }
    if (v.includes('WALLET') || v.includes('UNIVERSITY') || v.includes('CREDIT')) {
      return 'UNIVERSITY_CREDIT';
    }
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

    // --- MODULE 2: AUTHENTICATION & PROFILE SETTINGS ---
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
    async getFacilities(campus = '', lang = 'en') {
      const params = new URLSearchParams();
      if (campus && campus !== 'ALL') params.append('campus', translateCampus(campus));
      if (lang) params.append('lang', lang);
      const query = params.toString() ? `?${params.toString()}` : '';
      return await request(`/public/facilities${query}`, 'GET');
    },

    async createFacility(facilityData) {
      const photo = facilityData.imageUrl || facilityData.image || facilityData.photo || null;
      return await request('/public/facilities', 'POST', {
        ...facilityData,
        campus: translateCampus(facilityData.campus),
        ...(photo ? { imageUrl: photo, image: photo } : {}),
      });
    },

    async updateFacility(facilityId, facilityData = {}) {
      const id = typeof facilityId === 'object' && facilityId !== null ? facilityId.id : facilityId;
      const payload = { ...facilityData };
      if (payload.campus) payload.campus = translateCampus(payload.campus);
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

    // --- MODULE 4: 5-MIN SLOT HOLD, CHECKOUT, RESCHEDULE, HISTORY & CANCEL ---
    async holdSlot(facilityId, scheduleId, userId = null) {
      const user = getCurrentUser();
      const isObj = typeof facilityId === 'object' && facilityId !== null;
      const fid = Number(isObj ? (facilityId.facilityId || facilityId.courtId) : facilityId);
      const sid = Number(isObj ? (facilityId.scheduleId || facilityId.slotId) : scheduleId);
      const uid = Number((isObj ? facilityId.userId : userId) || user?.id);

      const res = await request('/bookings/hold', 'POST', {
        userId: uid,
        facilityId: fid,
        scheduleId: sid,
      });

      if (res?.data?.id) {
        lastHeldBooking = {
          bookingId: Number(res.data.id),
          facilityId: fid,
          scheduleId: sid,
        };
      }
      return res;
    },

    async checkout(bookingData = {}) {
      const user = getCurrentUser();
      const uid = Number(bookingData.userId || user?.id);
      const role = user?.role || 'STUDENT';
      const fid = Number(bookingData.facilityId || bookingData.courtId || lastHeldBooking?.facilityId);
      const sid = Number(bookingData.scheduleId || bookingData.slotId || lastHeldBooking?.scheduleId);
      const bid = bookingData.bookingId
        ? Number(bookingData.bookingId)
        : lastHeldBooking && lastHeldBooking.scheduleId === sid
          ? Number(lastHeldBooking.bookingId)
          : undefined;

      const paymentMethod = translatePaymentMethod(
        bookingData.paymentMethod || bookingData.paymentGateway || bookingData.payment,
        role
      );
      const paymentGateway = paymentMethod;

      const payload = {
        userId: uid,
        facilityId: fid,
        scheduleId: sid,
        ...(bid ? { bookingId: bid } : {}),
        paymentMethod,
        paymentGateway,
        cardLast4: bookingData.cardLast4 || null,
        discountCode: bookingData.discountCode || bookingData.promoCode || null,
      };

      const res = await request('/bookings/checkout', 'POST', payload);
      lastHeldBooking = null;

      // Sync updated wallet balance in localStorage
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
      const isObj = typeof scheduleIdOrData === 'object' && scheduleIdOrData !== null;
      const payload = isObj
        ? {
            userId: user?.id,
            ...scheduleIdOrData,
            scheduleId: Number(scheduleIdOrData.scheduleId || scheduleIdOrData.id || 0),
          }
        : {
            userId: user?.id,
            scheduleId: Number(scheduleIdOrData),
          };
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

    // --- MODULE 5: QR CODE TICKET, CHECK-IN, SOS, TASKS & ANALYTICS ---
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

    async enrollProgram(programId, paymentMethod = null, discountCode = null) {
      const user = getCurrentUser();
      const res = await request(`/programs/${programId}/enroll`, 'POST', {
        userId: user?.id,
        role: user?.role,
        paymentMethod,
        discountCode,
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

    async registerEvent(eventId, teamNameOrPayment = '', discountCode = null) {
      const user = getCurrentUser();
      const rawArg = String(teamNameOrPayment || '').trim();
      const isPaymentToken = ['UNIVERSITY_CREDIT', 'WALLET', 'CARD', 'VISA', 'PAYMOB_CARD', 'PAYMOB', 'STRIPE', 'CASH'].includes(rawArg.toUpperCase());
      const res = await request(`/events/${eventId}/register`, 'POST', {
        userId: user?.id,
        role: user?.role,
        teamName: isPaymentToken ? null : rawArg,
        paymentMethod: isPaymentToken ? translatePaymentMethod(rawArg, user?.role) : undefined,
        discountCode,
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

    // --- MODULE 8: REWARDS CATALOG & POINTS REDEMPTION ---
    async getRewards(userId = null) {
      const user = getCurrentUser();
      const uid = userId || user?.id;
      const query = uid ? `?userId=${uid}` : '';
      return await request(`/rewards${query}`, 'GET');
    },

    async redeemReward(rewardItemId) {
      const user = getCurrentUser();
      const res = await request('/rewards/redeem', 'POST', {
        userId: user?.id,
        rewardItemId: Number(rewardItemId),
      });
      if (user && res?.user) {
        saveSession(null, { ...user, ...res.user });
      }
      return res;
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
