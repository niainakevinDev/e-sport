import { ApiError } from "./errors.js";

const DEFAULT_PAGE = 1;
const DEFAULT_LIMIT = 20;
const MAX_LIMIT = 100;

export function paginationParams(query) {
    const page = parsePositiveInteger(query.page, DEFAULT_PAGE, "page");
    const limit = parsePositiveInteger(query.limit, DEFAULT_LIMIT, "limit");
    const offset = (page - 1) * limit;
    if (!Number.isSafeInteger(offset)) {
        throw new ApiError(400, "invalid_pagination", "page et limit dépassent la plage autorisée.");
    }
    if (limit > MAX_LIMIT) {
        throw new ApiError(
            400,
            "invalid_pagination",
            `limit ne peut pas dépasser ${MAX_LIMIT}.`
        );
    }
    return { page, limit, offset };
}

function parsePositiveInteger(value, fallback, field) {
    if (value === undefined) return fallback;
    if (typeof value !== "string" || !/^[1-9]\d*$/.test(value)) {
        throw new ApiError(
            400,
            "invalid_pagination",
            `${field} doit être un entier positif.`
        );
    }
    const parsed = Number(value);
    if (!Number.isSafeInteger(parsed)) {
        throw new ApiError(400, "invalid_pagination", `${field} est trop grand.`);
    }
    return parsed;
}

export function paginationMeta(page, limit, total) {
    return {
        page,
        limit,
        total,
        totalPages: Math.ceil(total / limit),
        hasPrevious: page > 1,
        hasNext: page * limit < total
    };
}

export function paginatedResponse(items, page, limit, total) {
    return {
        data: items,
        pagination: paginationMeta(page, limit, total)
    };
}
