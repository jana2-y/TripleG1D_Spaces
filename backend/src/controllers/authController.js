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

<<<<<<< HEAD
    if ((role === 'STUDENT' || role === 'STAFF') && !universityId) {
      return res.status(400).json({ message: 'University ID is required for Students and Staff.' });
=======
    if ((role === 'STUDENT' || role === 'STAFF' || role === 'COACH') && !universityId) {
      return res.status(400).json({ message: 'University ID is required for Students, Staff, and Coaches.' });
>>>>>>> 36186b61aa58e51dbeeb33fc9bfc2f021c2b5190
    }

    const passwordHash = await bcrypt.hash(password, 10);

    const newUser = await prisma.user.create({
      data: {
        fullName,
        email,
        passwordHash,
        role,
        campus: role === 'EXTERNAL_GUEST' ? 'GIU' : campus,
<<<<<<< HEAD
        universityId: universityId || null,
        faculty: faculty || null,
        phone: phone || null,
        nationalId: nationalId || null,
=======
        universityId: universityId ? String(universityId).trim() : null,
        faculty: faculty ? String(faculty).trim() : null,
        phone: phone ? String(phone).trim() : null,
        nationalId: nationalId ? String(nationalId).trim() : null,
>>>>>>> 36186b61aa58e51dbeeb33fc9bfc2f021c2b5190
        universityCredit: role === 'EXTERNAL_GUEST' ? 0.00 : 1000.00,
      },
    });

<<<<<<< HEAD
    res.status(201).json({
      message: 'Account created successfully! Please sign in.',
=======
    const token = jwt.sign(
      { id: newUser.id, role: newUser.role, campus: newUser.campus },
      process.env.JWT_SECRET,
      { expiresIn: '24h' }
    );

    res.status(201).json({
      message: 'Account created successfully! Please sign in.',
      token,
>>>>>>> 36186b61aa58e51dbeeb33fc9bfc2f021c2b5190
      user: {
        id: newUser.id,
        fullName: newUser.fullName,
        email: newUser.email,
        role: newUser.role,
        campus: newUser.campus,
<<<<<<< HEAD
        universityCredit: newUser.universityCredit,
=======
        universityId: newUser.universityId,
        faculty: newUser.faculty,
        phone: newUser.phone,
        universityCredit: newUser.universityCredit,
        bonusPoints: newUser.bonusPoints || 0,
        enrolledPrograms: 0,
>>>>>>> 36186b61aa58e51dbeeb33fc9bfc2f021c2b5190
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

    const user = await prisma.user.findUnique({ where: { email } });
    if (!user) {
      return res.status(401).json({ message: 'Invalid email or password' });
    }

    const isMatch = await bcrypt.compare(password, user.passwordHash);
    if (!isMatch) {
      return res.status(401).json({ message: 'Invalid email or password' });
    }

    const token = jwt.sign(
      { id: user.id, role: user.role, campus: user.campus },
      process.env.JWT_SECRET,
      { expiresIn: '24h' }
    );

<<<<<<< HEAD
=======
    const enrolledPrograms = await prisma.programEnrollment.count({
      where: { userId: user.id, status: 'ACTIVE' },
    }).catch(() => 0);

>>>>>>> 36186b61aa58e51dbeeb33fc9bfc2f021c2b5190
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
<<<<<<< HEAD
        universityCredit: user.universityCredit,
=======
        faculty: user.faculty,
        phone: user.phone,
        universityCredit: user.universityCredit,
        penaltyFee: user.penaltyFee,
        bannedUntil: user.bannedUntil,
        discountCode: user.discountCode,
        preferredLang: user.preferredLang,
        bonusPoints: user.bonusPoints || 0,
        enrolledPrograms,
>>>>>>> 36186b61aa58e51dbeeb33fc9bfc2f021c2b5190
      },
    });
  } catch (error) {
    res.status(500).json({ message: 'Login failed', error: error.message });
  }
};

<<<<<<< HEAD
// ===== 1) Add to src/controllers/authController.js (above module.exports) =====
// GET /api/auth/me  -> fresh account data (wallet balance, penalty, ban, discount code)
const me = async (req, res) => {
  try {
    if (!req.user?.id) return res.status(401).json({ message: 'Unauthorized' });
    const u = await prisma.user.findUnique({ where: { id: req.user.id } });
    if (!u) return res.status(404).json({ message: 'User not found' });
=======
// GET /api/auth/me -> fresh account data (wallet balance, penalty, ban, discount code, enrolled programs)
const me = async (req, res) => {
  try {
    if (!req.user?.id) return res.status(401).json({ message: 'Unauthorized' });
    const u = await prisma.user.findUnique({ where: { id: Number(req.user.id) } });
    if (!u) return res.status(404).json({ message: 'User not found' });

    const enrolledPrograms = await prisma.programEnrollment.count({
      where: { userId: u.id, status: 'ACTIVE' },
    }).catch(() => 0);

>>>>>>> 36186b61aa58e51dbeeb33fc9bfc2f021c2b5190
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
<<<<<<< HEAD
=======
        nationalId: u.nationalId,
>>>>>>> 36186b61aa58e51dbeeb33fc9bfc2f021c2b5190
        universityCredit: u.universityCredit,
        penaltyFee: u.penaltyFee,
        bannedUntil: u.bannedUntil,
        discountCode: u.discountCode,
<<<<<<< HEAD
=======
        preferredLang: u.preferredLang,
        bonusPoints: u.bonusPoints || 0,
        enrolledPrograms,
>>>>>>> 36186b61aa58e51dbeeb33fc9bfc2f021c2b5190
      },
    });
  } catch (error) {
    res.status(500).json({ message: 'Failed to load account', error: error.message });
  }
};
<<<<<<< HEAD
module.exports = { register, login, me };
=======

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
>>>>>>> 36186b61aa58e51dbeeb33fc9bfc2f021c2b5190
