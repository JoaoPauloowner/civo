import { randomBytes, scryptSync, timingSafeEqual } from "node:crypto";

const KEY_LENGTH = 64;

/**
 * Gera hash seguro de senha com salt aleatório usando scrypt.
 * Nunca armazena senha em texto puro.
 */
export function hashPassword(password: string): string {
  if (password.length < 8) {
    throw new Error("A senha deve ter ao menos 8 caracteres.");
  }

  const salt = randomBytes(16).toString("hex");
  const derived = scryptSync(password, salt, KEY_LENGTH).toString("hex");
  return `scrypt:${salt}:${derived}`;
}

/**
 * Compara senha em texto com hash armazenado em tempo constante.
 */
export function verifyPassword(password: string, storedHash: string): boolean {
  const parts = storedHash.split(":");
  if (parts.length !== 3 || parts[0] !== "scrypt") {
    return false;
  }

  const [, salt, originalHex] = parts;
  if (!salt || !originalHex) {
    return false;
  }

  const originalBuf = Buffer.from(originalHex, "hex");
  const derivedBuf = scryptSync(password, salt, KEY_LENGTH);

  if (originalBuf.length !== derivedBuf.length) {
    return false;
  }

  return timingSafeEqual(originalBuf, derivedBuf);
}
