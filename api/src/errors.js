export class ApiError extends Error {
    constructor(status, code, message) {
        super(message);
        this.status = status;
        this.code = code;
    }
}

export function errorHandler(error, request, response, next) {
    if (response.headersSent) {
        return next(error);
    }

    let status = error.status;
    let code = error.code;
    let message = error.message;

    if (error.type === "entity.parse.failed") {
        status = 400;
        code = "invalid_json";
        message = "Le corps de la requête contient un JSON invalide.";
    } else if (error.type === "entity.too.large") {
        status = 413;
        code = "payload_too_large";
        message = "Le corps de la requête dépasse la taille maximale autorisée.";
    }

    if (!status) {
        switch (error.code) {
            case "23505":
                status = 409;
                code = "conflict";
                message = "Cette valeur existe déjà.";
                break;
            case "23503":
                status = 409;
                code = "related_record_conflict";
                message = "Cette opération est incompatible avec des données liées.";
                break;
            case "23514":
            case "23502":
            case "22P02":
            case "22003":
                status = 400;
                code = "invalid_data";
                message = "Les données ne respectent pas les contraintes de la base.";
                break;
            case "P0001":
                status = 422;
                code = "business_rule_violation";
                message = error.message;
                break;
            case "ECONNREFUSED":
            case "ETIMEDOUT":
            case "08000":
            case "08003":
            case "08006":
                status = 503;
                code = "database_unavailable";
                message = "La base de données est momentanément indisponible.";
                break;
            default:
                status = 500;
                code = "internal_error";
                message = "Une erreur interne est survenue.";
        }
    }

    if (status >= 500) {
        console.error("Erreur API:", error);
    }

    return response.status(status).json({
        error: {
            code: code ?? "request_error",
            message
        }
    });
}

export function notFound(resource = "Ressource") {
    return new ApiError(404, "not_found", `${resource} introuvable.`);
}
