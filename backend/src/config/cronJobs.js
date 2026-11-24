const cron = require('node-cron');
const prisma = require('./db');

function initCronJobs() {
  // Startup cleanup: Clear any existing bannedUntil dates from earlier tests so no account is locked
  prisma.user
    .updateMany({
      where: { bannedUntil: { not: null } },
      data: { bannedUntil: null, penaltyFee: 0 },
    })
    .then((res) => {
      if (res.count > 0) {
        console.log(`[Startup] Cleared active bans on ${res.count} user account(s).`);
      }
    })
    .catch(() => { });

  // 1. The 60-Second Slot Cleaner (Releases expired 5-minute holds & lifts expired 1-day bans)
  cron.schedule('* * * * *', async () => {
    try {
      const now = new Date();
      await prisma.user.updateMany({
        where: { bannedUntil: { lte: now } },
        data: { bannedUntil: null },
      });

      const expiredBookings = await prisma.booking.findMany({
        where: {
          status: 'PENDING_PAYMENT',
          lockedUntil: { lt: now },
        },
      });

      if (expiredBookings.length > 0) {
        for (const booking of expiredBookings) {
          await prisma.$transaction([
            prisma.booking.update({
              where: { id: booking.id },
              data: { status: 'EXPIRED' },
            }),
            prisma.schedule.update({
              where: { id: booking.scheduleId },
              data: { isAvailable: true },
            }),
          ]);
        }
        console.log(`[Cron] Released ${expiredBookings.length} expired slot holds back to public pool.`);
      }
    } catch (error) {
      console.error('[Cron Error] Slot cleaner failed:', error.message);
    }
  });

  // 2. Midnight 21-Day Inactivity Re-Engagement Job
  cron.schedule('0 0 * * *', async () => {
    try {
      const twentyOneDaysAgo = new Date();
      twentyOneDaysAgo.setDate(twentyOneDaysAgo.getDate() - 21);

      const inactiveUsers = await prisma.user.findMany({
        where: {
          role: { in: ['STUDENT', 'STAFF'] },
          bookings: {
            every: {
              createdAt: { lt: twentyOneDaysAgo },
            },
          },
        },
        take: 50,
      });

      if (inactiveUsers.length > 0) {
        for (const user of inactiveUsers) {
          await prisma.user.update({
            where: { id: user.id },
            data: { discountCode: 'WELCOME-BACK-20' },
          });
        }
        console.log(`[Cron] Assigned 20% welcome-back discount to ${inactiveUsers.length} inactive users.`);
      }
    } catch (error) {
      console.error('[Cron Error] Inactivity job failed:', error.message);
    }
  });

  console.log('⏰ Automated Background Cron Jobs Initialized.');
}

module.exports = { initCronJobs };