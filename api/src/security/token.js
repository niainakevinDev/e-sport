import { createHmac, timingSafeEqual } from "node:crypto";
import { ApiError } from "../errors.js";

const TOKEN_LIFETIME_SECONDS = 12 * 60 * 60;

function sign(value, secret) {
    return createHmac("sha256", secret).update(value).digest("base64url");
}

export function issueToken(user, secret, now = Date.now()) {
    const issuedAt = Math.floor(now / 1000);
    const expiresAt = issuedAt + TOKEN_LIFETIME_SECONDS;
    const header = Buffer.from(JSON.stringify({
        alg: "HS256",
        typ: "JWT"
    })).toString("base64url");
    const payload = Buffer.from(JSON.stringify({
        sub: String(user.getIdUser()),
        role: user.getRole(),
        iat: issuedAt,
        exp: expiresAt
    })).toString("base64url");
    const unsigned = `${header}.${payload}`;
    return {
        token: `${unsigned}.${sign(unsigned, secret)}`,
        expiresIn: TOKEN_LIFETIME_SECONDS
    };
}

export function verifyToken(token, secret, now = Date.now()) {
    const parts = token.split(".");
    if (parts.length !== 3) {
        throw new ApiError(401, "invalid_token", "Jeton invalide ou expiré.");
    }

    const unsigned = `${parts[0]}.${parts[1]}`;
    const expected = Buffer.from(sign(unsigned, secret));
    const supplied = Buffer.from(parts[2]);
    if (
        expected.length !== supplied.length ||
        !timingSafeEqual(expected, supplied)
    ) {
        throw new ApiError(401, "invalid_token", "Jeton invalide ou expiré.");
    }

    let header;
    let payload;
    try {
        header = JSON.parse(Buffer.from(parts[0], "base64url").toString("utf8"));
        payload = JSON.parse(Buffer.from(parts[1], "base64url").toString("utf8"));
    } catch {
        throw new ApiError(401, "invalid_token", "Jeton invalide ou expiré.");
    }

    const userId = Number(payload.sub);
    if (
        header.alg !== "HS256" ||
        header.typ !== "JWT" ||
        !/^[1-9]\d*$/.test(payload.sub ?? "") ||
        !Number.isSafeInteger(userId) ||
        !["joueur", "admin"].includes(payload.role) ||
        !Number.isInteger(payload.iat) ||
        !Number.isInteger(payload.exp) ||
        payload.exp <= Math.floor(now / 1000)
    ) {
        throw new ApiError(401, "invalid_token", "Jeton invalide ou expiré.");
    }

    return { id: userId, role: payload.role };
}
