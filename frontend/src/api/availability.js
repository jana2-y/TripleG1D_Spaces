// Live schedule fetcher using window.TripleG1D_API.getSchedules(facilityId, date)
export async function getSchedulesForDate(facilityId, dateStr) {
  const res = await window.TripleG1D_API.getSchedules(facilityId, dateStr);
  const schedules = Array.isArray(res) ? res : (res?.schedules || res?.data || []);
  return schedules.map((s) => ({
    id: s.id,
    scheduleId: s.id,
    facilityId: s.facilityId,
    date: String(s.date).slice(0, 10),
    start: s.startTime,
    end: s.endTime,
    startTime: s.startTime,
    endTime: s.endTime,
    durationHrs: s.durationHrs,
    isAvailable: Boolean(s.isAvailable),
    blockReason: s.blockReason ?? null,
  }));
}
