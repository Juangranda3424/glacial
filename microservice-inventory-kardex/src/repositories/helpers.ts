/** Rango (desde, hasta) de PostgREST a partir de page/limit */
export const pageRange = (page: number, limit: number): [number, number] => {
    const from = (page - 1) * limit;
    return [from, from + limit - 1];
};

/** Limpia un texto para usarlo dentro de .or(...ilike...) sin romper el filtro */
export const sanitizeSearch = (text: string): string =>
    text.replace(/[,()"\\]/g, ' ').replace(/[%_]/g, '\\$&').trim();

/** 'YYYY-MM-DD' -> inicio / fin del día (las columnas son timestamp sin zona) */
export const startOfDay = (d: string) => `${d}T00:00:00`;
export const endOfDay = (d: string) => `${d}T23:59:59.999`;
