const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const prisma = require('../config/db');

// POST /api/auth/register
const register = async (req, res) => {
  try {
    const {
      fullName,
      email,
      password,
      role = 'STUDENT',
      campus = 'GIU',
      universityId,
      faculty,
      phone,
      nationalId,
    } = req.body;

    if (!fullName || !email || !password) {
      return res.status(400).json({ message: 'Full name, email, and password are required.' });
    }

    const existingUser = await prisma.user.findUnique({ where: { email } });
    if (existingUser) {
      return res.status(400).json({ message: 'An account with this email already exists.' });
    }

    if (role === 'EXTERNAL_GUEST' && !nationalId) {
      return res.status(400).json({ message: 'National ID or Passport number is required for External Guests.' });
    }

    if ((role === 'STUDENT' || role === 'STAFF' || role === 'COACH') && !universityId) {
      return res.status(400).json({ message: 'University ID is required for Students, Staff, and Coaches.' });
    }

    const passwordHash = await bcrypt.hash(password, 10);

    const newUser = await prisma.user.create({
      data: {
        fullName,
        email,
        passwordHash,
        role,
        campus: role === 'EXTERNAL_GUEST' ? 'GIU' : campus,
        universityId: universityId ? String(universityId).trim() : null,
        faculty: faculty ? String(faculty).trim() : null,
        phone: phone ? String(phone).trim() : null,
        nationalId: nationalId ? String(nationalId).trim() : null,
        universityCredit: role === 'EXTERNAL_GUEST' ? 0.00 : 1000.00,
      },
    });

    const token = jwt.sign(
      { id: newUser.id, role: newUser.role, campus: newUser.campus },
      process.env.JWT_SECRET,
      { expiresIn: '24h' }
    );

    res.status(201).json({
      message: 'Account created successfully! Please sign in.',
      token,
      user: {
        id: newUser.id,
        fullName: newUser.fullName,
        email: newUser.email,
        role: newUser.role,
        campus: newUser.campus,
        universityId: newUser.universityId,
        faculty: newUser.faculty,
        phone: newUser.phone,
        universityCredit: newUser.universityCredit,
        bonusPoints: newUser.bonusPoints || 0,
        enrolledPrograms: 0,
      },
    });
  } catch (error) {
    res.status(500).json({ message: 'Registration failed', error: error.message });
  }
};

// POST /api/auth/login
const login = async (req, res) => {
  try {
    const { email, password } = req.body;

    let user = await prisma.user.findUnique({ where: { email } });
    if (!user) {
      return res.status(401).json({ message: 'Invalid email or password' });
    }

    const isMatch = await bcrypt.compare(password, user.passwordHash);
    if (!isMatch) {
      return res.status(401).json({ message: 'Invalid email or password' });
    }

    if (user.bannedUntil && new Date(user.bannedUntil) <= new Date()) {
      user = await prisma.user.update({
        where: { id: user.id },
        data: { bannedUntil: null },
      });
    }

    const token = jwt.sign(
      { id: user.id, role: user.role, campus: user.campus },
      process.env.JWT_SECRET,
      { expiresIn: '24h' }
    );

    const enrolledPrograms = await prisma.programEnrollment.count({
      where: { userId: user.id, status: 'ACTIVE' },
    }).catch(() => 0);

    res.status(200).json({
      message: 'Login successful',
      token,
      user: {
        id: user.id,
        fullName: user.fullName,
        email: user.email,
        role: user.role,
        campus: user.campus,
        universityId: user.universityId,
        faculty: user.faculty,
        phone: user.phone,
        nationalId: user.nationalId,
        universityCredit: user.universityCredit,
        penaltyFee: user.penaltyFee,
        cancellationCount: user.cancellationCount || 0,
        bannedUntil: user.bannedUntil,
        discountCode: user.discountCode,
        preferredLang: user.preferredLang,
        bonusPoints: user.bonusPoints || 0,
        enrolledPrograms,
      },
    });
  } catch (error) {
    res.status(500).json({ message: 'Login failed', error: error.message });
  }
};

// GET /api/auth/me -> fresh account data (wallet balance, penalty, ban, discount code, enrolled programs)
const me = async (req, res) => {
  try {
    if (!req.user?.id) return res.status(401).json({ message: 'Unauthorized' });
    let u = await prisma.user.findUnique({ where: { id: Number(req.user.id) } });
    if (!u) return res.status(404).json({ message: 'User not found' });

    if (u.bannedUntil && new Date(u.bannedUntil) <= new Date()) {
      u = await prisma.user.update({
        where: { id: u.id },
        data: { bannedUntil: null },
      });
    }

    const enrolledPrograms = await prisma.programEnrollment.count({
      where: { userId: u.id, status: 'ACTIVE' },
    }).catch(() => 0);

    res.status(200).json({
      user: {
        id: u.id,
        fullName: u.fullName,
        email: u.email,
        role: u.role,
        campus: u.campus,
        universityId: u.universityId,
        faculty: u.faculty,
        phone: u.phone,
        nationalId: u.nationalId,
        universityCredit: u.universityCredit,
        penaltyFee: u.penaltyFee,
        cancellationCount: u.cancellationCount || 0,
        bannedUntil: u.bannedUntil,
        discountCode: u.discountCode,
        preferredLang: u.preferredLang,
        bonusPoints: u.bonusPoints || 0,
        enrolledPrograms,
      },
    });
  } catch (error) {
    res.status(500).json({ message: 'Failed to load account', error: error.message });
  }
};

// PATCH /api/auth/profile (Update profile details, campus, language, or password)
const updateProfile = async (req, res) => {
  try {
    const userId = Number(req.user?.id || req.body?.userId);
    if (!userId) return res.status(401).json({ message: 'Unauthorized' });

    const existing = await prisma.user.findUnique({ where: { id: userId } });
    if (!existing) return res.status(404).json({ message: 'User not found' });

    const {
      fullName,
      phone,
      faculty,
      campus,
      universityId,
      preferredLang,
      currentPassword,
      newPassword,
      password,
    } = req.body;

    const updateData = {};
    if (fullName !== undefined && String(fullName).trim()) updateData.fullName = String(fullName).trim();
    if (phone !== undefined) updateData.phone = phone ? String(phone).trim() : null;
    if (faculty !== undefined) updateData.faculty = faculty ? String(faculty).trim() : null;
    if (campus !== undefined && ['GIU', 'GUC', 'BERLIN'].includes(String(campus).toUpperCase())) {
      updateData.campus = String(campus).toUpperCase();
    }
    if (universityId !== undefined && universityId !== existing.universityId) {
      updateData.universityId = universityId ? String(universityId).trim() : null;
    }
    if (preferredLang !== undefined) updateData.preferredLang = String(preferredLang);

    const nextPass = newPassword || password;
    if (nextPass) {
      if (currentPassword) {
        const valid = await bcrypt.compare(currentPassword, existing.passwordHash);
        if (!valid) {
          return res.status(400).json({ message: 'Current password is incorrect.' });
        }
      }
      if (String(nextPass).length < 8) {
        return res.status(400).json({ message: 'New password must be at least 8 characters.' });
      }
      updateData.passwordHash = await bcrypt.hash(String(nextPass), 10);
    }

    const updated = await prisma.user.update({
      where: { id: userId },
      data: updateData,
    });

    const enrolledPrograms = await prisma.programEnrollment.count({
      where: { userId: updated.id, status: 'ACTIVE' },
    }).catch(() => 0);

    res.status(200).json({
      message: 'Profile and settings updated successfully.',
      user: {
        id: updated.id,
        fullName: updated.fullName,
        email: updated.email,
        role: updated.role,
        campus: updated.campus,
        universityId: updated.universityId,
        faculty: updated.faculty,
        phone: updated.phone,
        nationalId: updated.nationalId,
        universityCredit: updated.universityCredit,
        penaltyFee: updated.penaltyFee,
        bannedUntil: updated.bannedUntil,
        discountCode: updated.discountCode,
        preferredLang: updated.preferredLang,
        bonusPoints: updated.bonusPoints || 0,
        enrolledPrograms,
      },
    });
  } catch (error) {
    res.status(500).json({ message: 'Failed to update profile', error: error.message });
  }
};

module.exports = { register, login, me, updateProfile };