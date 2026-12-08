import { promisify } from "node:util";
import { randomBytes, scrypt as scryptCallback, timingSafeEqual } from "node:crypto";

const scrypt = promisify(scryptCallback);
const KEY_LENGTH = 64;

export function isPasswordHash(value) {
    return typeof value === "string" && value.startsWith("scrypt$");
}

export async function hashPassword(password) {
    if (typeof password !== "string" || password.length === 0) {
        throw new TypeError("Le mot de passe doit être une chaîne non vide.");
    }

    const salt = randomBytes(16);
    const derivedKey = await scrypt(password, salt, KEY_LENGTH);
    return `scrypt$${salt.toString("hex")}$${derivedKey.toString("hex")}`;
}

export async function verifyPassword(password, storedValue) {
    if (typeof password !== "string" || typeof storedValue !== "string") {
        return { valid: false, needsRehash: false };
    }

    if (!isPasswordHash(storedValue)) {
        const supplied = Buffer.from(password);
        const stored = Buffer.from(storedValue);
        const valid =
            supplied.length === stored.length && timingSafeEqual(supplied, stored);
        return { valid, needsRehash: valid };
    }

    const [, saltHex, keyHex, ...extra] = storedValue.split("$");
    if (
        extra.length !== 0 ||
        !/^[\da-f]{32}$/i.test(saltHex ?? "") ||
        !/^[\da-f]{128}$/i.test(keyHex ?? "")
    ) {
        return { valid: false, needsRehash: false };
    }

    const expected = Buffer.from(keyHex, "hex");
    const actual = await scrypt(password, Buffer.from(saltHex, "hex"), expected.length);
    return {
        valid: timingSafeEqual(actual, expected),
        needsRehash: false
    };
}
