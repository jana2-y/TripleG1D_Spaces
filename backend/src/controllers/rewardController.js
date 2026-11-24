const prisma = require('../config/db');

const DEFAULT_REWARD_ITEMS = [
  {
    title: '20% Off-Peak Booking Voucher',
    description: 'Unlock a 20% discount code automatically applied to your next court or pitch reservation before 17:00.',
    pointsCost: 100,
    rewardType: 'DISCOUNT_CODE',
    rewardValue: '20',
    tierRequired: 'none',
    audience: 'ALL',
    stock: 150,
    isActive: true,
  },
  {
    title: 'Late Cancellation Penalty Waiver',
    description: 'Clears any active 50 EGP late-cancellation penalty fee and immediately lifts any temporary booking pause.',
    pointsCost: 150,
    rewardType: 'PENALTY_WAIVER',
    rewardValue: 'WAIVE-PENALTY',
    tierRequired: 'none',
    audience: 'ALL',
    stock: 100,
    isActive: true,
  },
  {
    title: '100 EGP University Wallet Top-Up',
    description: 'Instant +100 EGP credit added directly to your TripleG1D University Credit balance.',
    pointsCost: 250,
    rewardType: 'WALLET_CREDIT',
    rewardValue: '100',
    tierRequired: 'none',
    audience: 'INTERNAL',
    stock: 80,
    isActive: true,
  },
  {
    title: '250 EGP Athlete Credit Grant',
    description: 'Adds +250 EGP directly to your University Credit balance for courts or training programs.',
    pointsCost: 500,
    rewardType: 'WALLET_CREDIT',
    rewardValue: '250',
    tierRequired: 'none',
    audience: 'INTERNAL',
    stock: 40,
    isActive: true,
  },
];

const ensureDefaultRewardsSeeded = async () => {
  const count = await prisma.rewardItem.count();
  if (count === 0) {
    await prisma.rewardItem.createMany({ data: DEFAULT_REWARD_ITEMS });
  }
};

// Pure points calculation based on completed sessions + enrollments + bonus points (no Bronze/Silver/Gold tier bar restrictions)
const computeUserPoints = async (userId) => {
  if (!userId) return { earnedPoints: 0, redeemedPoints: 0, availablePoints: 0, completedSessions: 0, bonusPoints: 0 };

  const [user, bookings, redemptions] = await Promise.all([
    prisma.user.findUnique({ where: { id: Number(userId) } }),
    prisma.booking.findMany({
      where: {
        userId: Number(userId),
        status: { in: ['CONFIRMED', 'CHECKED_IN', 'COMPLETED'] },
      },
      include: { schedule: true },
    }),
    prisma.rewardRedemption.findMany({
      where: { userId: Number(userId) },
    }),
  ]);

  const now = Date.now();
  let completedSessions = 0;
  bookings.forEach((b) => {
    if (b.status === 'COMPLETED' || b.status === 'CHECKED_IN') {
      completedSessions += 1;
    } else if (b.schedule) {
      const dateStr = (
        b.schedule.date instanceof Date
          ? b.schedule.date.toISOString()
          : String(b.schedule.date)
      ).slice(0, 10);
      const endsAt = new Date(`${dateStr}T${b.schedule.endTime}:00`).getTime();
      if (endsAt <= now) completedSessions += 1;
    }
  });

  const sessionPoints = completedSessions * 50;
  const bonus = Number(user?.bonusPoints || 0);
  const earnedPoints = sessionPoints + bonus;
  const redeemedPoints = redemptions.reduce((sum, r) => sum + Number(r.pointsSpent || 0), 0);
  const availablePoints = Math.max(0, earnedPoints - redeemedPoints);

  return {
    earnedPoints,
    redeemedPoints,
    availablePoints,
    completedSessions,
    bonusPoints: bonus,
  };
};

// GET /api/rewards
const getRewardsDashboard = async (req, res) => {
  try {
    await ensureDefaultRewardsSeeded();
    const userId = req.user?.id || req.query?.userId;

    const [items, pointsSummary, myRedemptions, allRedemptions] = await Promise.all([
      prisma.rewardItem.findMany({
        where: { isActive: true },
        orderBy: { pointsCost: 'asc' },
      }),
      computeUserPoints(userId),
      userId
        ? prisma.rewardRedemption.findMany({
            where: { userId: Number(userId) },
            include: { rewardItem: true },
            orderBy: { redeemedAt: 'desc' },
          })
        : [],
      prisma.rewardRedemption.findMany({
        include: {
          user: { select: { id: true, fullName: true, email: true, campus: true, role: true } },
          rewardItem: true,
        },
        orderBy: { redeemedAt: 'desc' },
        take: 30,
      }),
    ]);

    res.status(200).json({
      message: 'Rewards catalog and points fetched successfully',
      pointsSummary,
      items,
      myRedemptions,
      allRedemptions,
    });
  } catch (error) {
    res.status(500).json({ message: 'Failed to load rewards', error: error.message });
  }
};

// POST /api/rewards/redeem (Pure points redemption without any Bronze/Silver/Gold tier gating)
const redeemReward = async (req, res) => {
  try {
    const userId = Number(req.user?.id || req.body?.userId);
    const rewardItemId = Number(req.body?.rewardItemId || req.body?.id || 0);

    if (!userId) {
      return res.status(401).json({ message: 'Please sign in to redeem rewards.' });
    }

    const [user, item, pointsSummary] = await Promise.all([
      prisma.user.findUnique({ where: { id: userId } }),
      rewardItemId ? prisma.rewardItem.findUnique({ where: { id: rewardItemId } }) : null,
      computeUserPoints(userId),
    ]);

    if (!user) return res.status(404).json({ message: 'User not found.' });
    if (!item || !item.isActive) return res.status(404).json({ message: 'Reward item not found.' });
    if (item.stock <= 0) return res.status(400).json({ message: 'This reward is currently out of stock.' });

    // Only check available points — no tier restrictions!
    if (pointsSummary.availablePoints < item.pointsCost) {
      return res.status(400).json({
        message: `Not enough points. You need ${item.pointsCost} pts, but have ${pointsSummary.availablePoints} pts available.`,
      });
    }

    const codeIssued = item.rewardType === 'DISCOUNT_CODE'
      ? `TG-${Math.random().toString(36).substring(2, 10).toUpperCase()}`
      : `${item.rewardType}-${Date.now().toString().slice(-5)}`;

    const result = await prisma.$transaction(async (tx) => {
      await tx.rewardItem.update({
        where: { id: item.id },
        data: { stock: { decrement: 1 } },
      });

      const redemption = await tx.rewardRedemption.create({
        data: {
          userId,
          rewardItemId: item.id,
          pointsSpent: item.pointsCost,
          codeIssued,
        },
        include: { rewardItem: true },
      });

      const userUpdate = {};
      if (item.rewardType === 'DISCOUNT_CODE') {
        userUpdate.discountCode = codeIssued;
      } else if (item.rewardType === 'WALLET_CREDIT') {
        userUpdate.universityCredit = { increment: Number(item.rewardValue || 100) };
      } else if (item.rewardType === 'PENALTY_WAIVER') {
        userUpdate.penaltyFee = 0;
        userUpdate.bannedUntil = null;
      }

      const updatedUser = Object.keys(userUpdate).length > 0
        ? await tx.user.update({ where: { id: userId }, data: userUpdate })
        : user;

      return { redemption, updatedUser };
    });

    const updatedPoints = await computeUserPoints(userId);

    res.status(201).json({
      message: `Redeemed "${item.title}"!`,
      code: codeIssued,
      redemption: result.redemption,
      pointsSummary: updatedPoints,
      user: {
        id: result.updatedUser.id,
        universityCredit: Number(result.updatedUser.universityCredit),
        discountCode: result.updatedUser.discountCode,
        penaltyFee: Number(result.updatedUser.penaltyFee),
        bannedUntil: result.updatedUser.bannedUntil,
        bonusPoints: result.updatedUser.bonusPoints,
      },
    });
  } catch (error) {
    res.status(500).json({ message: 'Failed to redeem reward', error: error.message });
  }
};

// POST /api/rewards/items (Admin creates a new reward item / offer)
const createRewardItem = async (req, res) => {
  try {
    const {
      title,
      description,
      pointsCost = 100,
      rewardType = 'DISCOUNT_CODE',
      rewardValue,
      discountPercent,
      tierRequired = 'none',
      audience = 'ALL',
      expiresAt = null,
      stock = 100000,
    } = req.body;

    if (!title || !description) {
      return res.status(400).json({ message: 'Title and description are required.' });
    }

    const resolvedValue = rewardValue !== undefined
      ? String(rewardValue).trim()
      : (discountPercent !== undefined ? String(discountPercent).trim() : '20');

    const item = await prisma.rewardItem.create({
      data: {
        title: String(title).trim(),
        description: String(description).trim(),
        pointsCost: Number(pointsCost),
        rewardType: String(rewardType).toUpperCase(),
        rewardValue: resolvedValue,
        tierRequired: String(tierRequired || 'none').toLowerCase(),
        audience: audience ? String(audience).toUpperCase() : 'ALL',
        expiresAt: expiresAt ? String(expiresAt).trim() : null,
        stock: Number(stock || 100000),
        isActive: true,
      },
    });

    res.status(201).json({
      message: 'Reward item added to catalog.',
      item,
    });
  } catch (error) {
    res.status(500).json({ message: 'Failed to create reward item', error: error.message });
  }
};

// PATCH /api/rewards/items/:id (Admin updates a reward item)
const updateRewardItem = async (req, res) => {
  try {
    const id = parseInt(req.params.id, 10);
    const { title, description, pointsCost, rewardType, rewardValue, discountPercent, tierRequired, audience, expiresAt, stock, isActive } = req.body;

    const data = {};
    if (title !== undefined) data.title = String(title).trim();
    if (description !== undefined) data.description = String(description).trim();
    if (pointsCost !== undefined) data.pointsCost = Number(pointsCost);
    if (rewardType !== undefined) data.rewardType = String(rewardType).toUpperCase();
    if (rewardValue !== undefined) data.rewardValue = String(rewardValue);
    else if (discountPercent !== undefined) data.rewardValue = String(discountPercent);
    if (tierRequired !== undefined) data.tierRequired = String(tierRequired).toLowerCase();
    if (audience !== undefined) data.audience = audience ? String(audience).toUpperCase() : 'ALL';
    if (expiresAt !== undefined) data.expiresAt = expiresAt ? String(expiresAt).trim() : null;
    if (stock !== undefined) data.stock = Number(stock);
    if (isActive !== undefined) data.isActive = Boolean(isActive);

    const item = await prisma.rewardItem.update({
      where: { id },
      data,
    });

    res.status(200).json({ message: 'Reward item updated.', item });
  } catch (error) {
    res.status(500).json({ message: 'Failed to update reward item', error: error.message });
  }
};

// DELETE /api/rewards/items/:id (Admin deletes a reward item)
const deleteRewardItem = async (req, res) => {
  try {
    const id = parseInt(req.params.id, 10);
    await prisma.$transaction(async (tx) => {
      await tx.rewardRedemption.deleteMany({ where: { rewardItemId: id } });
      await tx.rewardItem.delete({ where: { id } });
    });
    res.status(200).json({ message: 'Reward item removed.' });
  } catch (error) {
    res.status(500).json({ message: 'Failed to delete reward item', error: error.message });
  }
};

// POST /api/rewards/grant (Admin grants bonus points, discount code, or credit to a user)
const grantUserReward = async (req, res) => {
  try {
    const { userId, email, bonusPoints = 0, discountCode, addCredit = 0 } = req.body;

    let targetUser = null;
    if (userId) {
      targetUser = await prisma.user.findUnique({ where: { id: Number(userId) } });
    } else if (email) {
      targetUser = await prisma.user.findUnique({ where: { email: String(email).trim() } });
    }

    if (!targetUser) {
      return res.status(404).json({ message: 'Target user not found.' });
    }

    const updateData = {};
    if (Number(bonusPoints) !== 0) {
      updateData.bonusPoints = { increment: Number(bonusPoints) };
    }
    if (discountCode !== undefined && String(discountCode).trim() !== '') {
      updateData.discountCode = String(discountCode).trim().toUpperCase();
    }
    if (Number(addCredit) !== 0) {
      updateData.universityCredit = { increment: Number(addCredit) };
    }

    const updated = await prisma.user.update({
      where: { id: targetUser.id },
      data: updateData,
    });

    res.status(200).json({
      message: `Granted reward to ${updated.fullName}.`,
      user: updated,
    });
  } catch (error) {
    res.status(500).json({ message: 'Failed to grant reward', error: error.message });
  }
};

module.exports = {
  getRewardsDashboard,
  redeemReward,
  createRewardItem,
  updateRewardItem,
  deleteRewardItem,
  grantUserReward,
};
