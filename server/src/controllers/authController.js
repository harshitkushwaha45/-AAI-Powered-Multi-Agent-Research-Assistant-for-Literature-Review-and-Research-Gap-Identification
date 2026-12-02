import { User, serializeUser } from "../models/User.js";
import {
  getJwtSecret,
  hashPassword,
  verifyPassword,
  signAccessToken,
  validateRegistrationInput,
  validateLoginInput,
} from "../utils/authUtils.js";

// Lazily initialized dummy hash so unknown-email logins still spend scrypt verification work.
let dummyPasswordHashPromise = null;
function getDummyPasswordHash() {
  if (!dummyPasswordHashPromise) {
    dummyPasswordHashPromise = hashPassword("dummy-constant-time-check-secret");
  }
  return dummyPasswordHashPromise;
}

export async function register(req, res) {
  // Ensure JWT signing is properly configured before persisting a new user.
  getJwtSecret();

  const validation = validateRegistrationInput(req.body);
  if (!validation.valid) {
    return res.status(400).json({ error: validation.error });
  }

  const { name, email, password } = validation.data;

  const existing = await User.findOne({ email }).select("_id").lean();
  if (existing) {
    return res.status(409).json({ error: "An account with this email already exists." });
  }

  const passwordHash = await hashPassword(password);

  let user;
  try {
    user = await User.create({
      name,
      email,
      passwordHash,
      lastLoginAt: new Date(),
    });
  } catch (err) {
    if (err.code === 11000) {
      return res.status(409).json({ error: "An account with this email already exists." });
    }
    throw err;
  }

  let token;
  try {
    token = signAccessToken(user);
  } catch (err) {
    await User.deleteOne({ _id: user._id }).catch(() => {});
    throw err;
  }

  return res.status(201).json({ token, user: serializeUser(user) });
}

export async function login(req, res) {
  getJwtSecret();

  const validation = validateLoginInput(req.body);
  if (!validation.valid) {
    return res.status(400).json({ error: validation.error });
  }

  const { email, password } = validation.data;
  const user = await User.findOne({ email }).select("+passwordHash");

  if (!user) {
    const dummyHash = await getDummyPasswordHash();
    await verifyPassword(password, dummyHash);
    return res.status(401).json({ error: "Invalid email or password." });
  }

  const matches = await verifyPassword(password, user.passwordHash);
  if (!matches) {
    return res.status(401).json({ error: "Invalid email or password." });
  }

  await User.updateOne({ _id: user._id }, { $set: { lastLoginAt: new Date() } });

  const token = signAccessToken(user);
  return res.json({ token, user: serializeUser(user) });
}

export async function getMe(req, res) {
  const user = await User.findById(req.user.id).lean();
  if (!user) {
    return res.status(401).json({ error: "User account no longer exists." });
  }
  return res.json({ user: serializeUser(user) });
}

export async function logout(_req, res) {
  return res.json({ ok: true });
}
