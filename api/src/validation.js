import { ApiError } from "./errors.js";

export function bodyObject(body) {
    if (!body || typeof body !== "object" || Array.isArray(body)) {
        throw new ApiError(400, "invalid_body", "Le corps JSON doit être un objet.");
    }
    return body;
}

export function exactKeys(body, allowed, required = []) {
    bodyObject(body);
    const unknown = Object.keys(body).filter((key) => !allowed.includes(key));
    if (unknown.length) {
        throw new ApiError(
            400,
            "unknown_fields",
            `Champ(s) non autorisé(s): ${unknown.join(", ")}.`
        );
    }
    const missing = required.filter((key) => !Object.hasOwn(body, key));
    if (missing.length) {
        throw new ApiError(
            400,
            "missing_fields",
            `Champ(s) obligatoire(s): ${missing.join(", ")}.`
        );
    }
}

export function stringField(body, key, { min = 1, max = 255, trim = true } = {}) {
    const value = body[key];
    if (typeof value !== "string") {
        throw new ApiError(400, "invalid_field", `${key} doit être une chaîne.`);
    }
    const normalized = trim ? value.trim() : value;
    if (normalized.length < min || normalized.length > max) {
        throw new ApiError(
            400,
            "invalid_field",
            `${key} doit contenir entre ${min} et ${max} caractères.`
        );
    }
    return normalized;
}

export function enumField(body, key, allowed) {
    const value = stringField(body, key, { max: 20 });
    if (!allowed.includes(value)) {
        throw new ApiError(
            400,
            "invalid_field",
            `${key} doit valoir : ${allowed.join(", ")}.`
        );
    }
    return value;
}

export function numberField(body, key, { min = 0, integer = false } = {}) {
    const value = body[key];
    if (
        (typeof value !== "number" && typeof value !== "string") ||
        String(value).trim() === ""
    ) {
        throw new ApiError(400, "invalid_field", `${key} doit être un nombre.`);
    }
    const parsed = Number(value);
    if (
        !Number.isFinite(parsed) ||
        parsed < min ||
        (integer && !Number.isInteger(parsed))
    ) {
        throw new ApiError(400, "invalid_field", `${key} a une valeur invalide.`);
    }
    return parsed;
}

export function pathId(value, field = "id") {
    if (!/^[1-9]\d*$/.test(value ?? "")) {
        throw new ApiError(400, "invalid_id", `${field} doit être un entier positif.`);
    }
    const parsed = Number(value);
    if (!Number.isSafeInteger(parsed)) {
        throw new ApiError(400, "invalid_id", `${field} dépasse la valeur autorisée.`);
    }
    return parsed;
}

export function emailField(body, key = "email") {
    const email = stringField(body, key, { min: 3, max: 255 }).toLowerCase();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
        throw new ApiError(400, "invalid_email", "Adresse email invalide.");
    }
    return email;
}

export function dateField(body, key) {
    const value = stringField(body, key, { max: 50 });
    const date = new Date(value);
    if (Number.isNaN(date.getTime())) {
        throw new ApiError(400, "invalid_date", `${key} doit être une date valide.`);
    }
    return date.toISOString();
}

export function moneyField(body, key, min = 0) {
    const raw = String(body[key] ?? "");
    if (!/^\d+(?:\.\d{1,2})?$/.test(raw)) {
        throw new ApiError(400, "invalid_amount", `${key} ne peut pas dépasser 2 décimales.`);
    }
    return numberField(body, key, { min });
}

export function positiveMoneyField(body, key) {
    return moneyField(body, key, Number.EPSILON);
}
