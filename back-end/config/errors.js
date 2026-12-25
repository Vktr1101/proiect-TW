import { ZodError } from 'zod';

// Eroare cu raspuns pregatit pentru client: { error: { code, message, details } }
export class ApiError extends Error {
    constructor(status, code, message, details) {
        super(message);
        this.status = status;
        this.code = code;
        this.details = details;
    }
}

export const notFoundHandler = (req, res, next) => {
    next(new ApiError(404, 'ROUTE_NOT_FOUND', 'Ruta nu exista!'));
};

const toApiError = (err) => {
    if (err instanceof ApiError) {
        return err;
    }
    if (err instanceof ZodError) {
        const details = err.issues.map(({ path, message }) => ({ field: path.join('.'), message }));
        return new ApiError(400, 'VALIDATION_ERROR', 'Datele trimise nu sunt valide!', details);
    }
    // Erori produse de Express, de exemplu JSON scris gresit
    if (err.status >= 400 && err.status < 500) {
        return new ApiError(err.status, 'BAD_REQUEST', 'Cererea nu este valida!');
    }
    return null;
};

// Express recunoaste un handler de erori dupa cei 4 parametri
export const errorHandler = (err, req, res, next) => {
    if (res.headersSent) {
        return next(err);
    }

    let apiError = toApiError(err);
    if (!apiError) {
        // Detaliile raman in consola, clientul primeste doar un mesaj general
        console.log(err);
        apiError = new ApiError(500, 'INTERNAL_ERROR', 'A aparut o eroare pe server!');
    }

    const { status, code, message, details } = apiError;
    return res.status(status).json({ error: { code, message, details } });
};
