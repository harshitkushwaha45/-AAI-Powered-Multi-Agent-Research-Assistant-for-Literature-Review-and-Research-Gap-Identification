import crypto from "node:crypto";
import jwt from "jsonwebtoken";
import { env } from "../config/env.js";
import { sanitizeUntrustedText } from "./entityNormalizer.js";

const SCRYPT_KEYLEN = 64;
const SCRYPT_PARAMS = { N: 16384, r: 8, p: 1 };
const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

let ephemeralDevSecret = null;

function scryptAsync(password, salt) {
  return new Promise((resolve, reject) => {
    crypto.scrypt(password, salt, SCRYPT_KEYLEN, SCRYPT_PARAMS, (err, derivedKey) => {
      if (err) reject(err);
      else resolve(derivedKey);
    });
  });
}

/**
 * Resolves the HMAC signing secret for JWTs.
 * Requires an explicit secret of at least 32 characters in production.
 * In development/test, falls back to a process-scoped CSPRNG secret if unset.
 */
export function getJwtSecret() {
  if (env.jwtSecret && env.jwtSecret.length >= 32) {
    return env.jwtSecret;
  }

  if (env.nodeEnv === "production") {
    const err = new Error(
      "Server authentication is misconfigured: JWT_SECRET must be set to at least 32 characters."
    );
    err.statusCode = 500;
    throw err;
  }

  if (!ephemeralDevSecret) {
    ephemeralDevSecret = crypto.randomBytes(48).toString("hex");
  }
  return ephemeralDevSecret;
}

/**
 * Hashes a plaintext password using scrypt with a per-user 16-byte random salt.
 */
export async function hashPassword(password) {
  if (typeof password !== "string" || password.length < 8 || password.length > 128) {
    throw new Error("Password must be between 8 and 128 characters.");
  }
  const salt = crypto.randomBytes(16).toString("hex");
  const derivedKey = await scryptAsync(password, salt);
  return `scrypt$${salt}$${derivedKey.toString("hex")}`;
}

/**
 * Verifies a plaintext password against a stored `scrypt$salt$hash` string in constant time.
 */
export async function verifyPassword(password, storedHash) {
  if (typeof password !== "string" || typeof storedHash !== "string" || password.length > 128) {
    return false;
  }
  const parts = storedHash.split("$");
  if (parts.length !== 3 || parts[0] !== "scrypt") {
    return false;
  }

  const [, salt, expectedHex] = parts;
  if (!salt || !expectedHex) return false;

  const expectedBuf = Buffer.from(expectedHex, "hex");
  if (expectedBuf.length !== SCRYPT_KEYLEN) return false;

  const derivedBuf = await scryptAsync(password, salt);
  if (derivedBuf.length !== expectedBuf.length) return false;

  return crypto.timingSafeEqual(derivedBuf, expectedBuf);
}

/**
 * Signs a short-lived HS256 JWT access token for an authenticated user.
 */
export function signAccessToken(user) {
  const payload = {
    sub: String(user._id ?? user.id),
    email: user.email,
    name: user.name,
    role: user.role || "user",
  };
  return jwt.sign(payload, getJwtSecret(), {
    algorithm: "HS256",
    expiresIn: env.jwtExpiresIn || "7d",
  });
}

/**
 * Verifies an HS256 JWT access token and returns its decoded payload.
 */
export function verifyAccessToken(token) {
  return jwt.verify(token, getJwtSecret(), {
    algorithms: ["HS256"],
  });
}

export function normalizeEmail(email) {
  return typeof email === "string" ? email.trim().toLowerCase() : "";
}

export function isValidEmail(email) {
  return typeof email === "string" && email.length > 0 && email.length <= 254 && EMAIL_REGEX.test(email);
}

/**
 * Validates and normalizes user registration input.
 */
export function validateRegistrationInput({ name, email, password } = {}) {
  const cleanName = sanitizeUntrustedText(typeof name === "string" ? name : "", 80).trim();
  const cleanEmail = normalizeEmail(email);

  if (cleanName.length < 2 || cleanName.length > 80) {
    return { valid: false, error: "Full name must be between 2 and 80 characters." };
  }
  if (!isValidEmail(cleanEmail)) {
    return { valid: false, error: "Please enter a valid email address." };
  }
  if (typeof password !== "string" || password.length < 8 || password.length > 128) {
    return { valid: false, error: "Password must be between 8 and 128 characters." };
  }

  return {
    valid: true,
    data: { name: cleanName, email: cleanEmail, password },
  };
}

/**
 * Validates and normalizes user login input.
 */
export function validateLoginInput({ email, password } = {}) {
  const cleanEmail = normalizeEmail(email);
  if (!isValidEmail(cleanEmail) || typeof password !== "string" || !password || password.length > 128) {
    return { valid: false, error: "Valid email and password are required." };
  }
  return {
    valid: true,
    data: { email: cleanEmail, password },
  };
}
