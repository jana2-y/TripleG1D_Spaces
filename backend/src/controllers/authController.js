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

    if ((role === 'STUDENT' || role === 'STAFF') && !universityId) {
      return res.status(400).json({ message: 'University ID is required for Students and Staff.' });
    }

    const passwordHash = await bcrypt.hash(password, 10);

    const newUser = await prisma.user.create({
      data: {
        fullName,
        email,
        passwordHash,
        role,
        campus: role === 'EXTERNAL_GUEST' ? 'GIU' : campus,
        universityId: universityId || null,
        faculty: faculty || null,
        phone: phone || null,
        nationalId: nationalId || null,
        universityCredit: role === 'EXTERNAL_GUEST' ? 0.00 : 1000.00,
      },
    });

    res.status(201).json({
      message: 'Account created successfully! Please sign in.',
      user: {
        id: newUser.id,
        fullName: newUser.fullName,
        email: newUser.email,
        role: newUser.role,
        campus: newUser.campus,
        universityCredit: newUser.universityCredit,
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
        universityCredit: user.universityCredit,
      },
    });
  } catch (error) {
    res.status(500).json({ message: 'Login failed', error: error.message });
  }
};

// ===== 1) Add to src/controllers/authController.js (above module.exports) =====
// GET /api/auth/me  -> fresh account data (wallet balance, penalty, ban, discount code)
const me = async (req, res) => {
  try {
    if (!req.user?.id) return res.status(401).json({ message: 'Unauthorized' });
    const u = await prisma.user.findUnique({ where: { id: req.user.id } });
    if (!u) return res.status(404).json({ message: 'User not found' });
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
        universityCredit: u.universityCredit,
        penaltyFee: u.penaltyFee,
        bannedUntil: u.bannedUntil,
        discountCode: u.discountCode,
      },
    });
  } catch (error) {
    res.status(500).json({ message: 'Failed to load account', error: error.message });
  }
};
module.exports = { register, login, me };