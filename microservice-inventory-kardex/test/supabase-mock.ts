import { vi } from 'vitest';

export type QueryResult = { data?: unknown; error?: unknown; count?: number | null };

export type RecordedCall = [method: string, args: unknown[]];

/**
 * Query builder encadenable y "awaitable" que imita al de supabase-js:
 * cada método devuelve el mismo builder y al hacer await resuelve `result`.
 */
export const createQueryBuilder = (result: QueryResult) => {
    const calls: RecordedCall[] = [];
    const builder: any = new Proxy(
        {},
        {
            get(_target, prop) {
                if (prop === 'then') {
                    return (resolve: (v: unknown) => unknown, reject: (e: unknown) => unknown) =>
                        Promise.resolve(result).then(resolve, reject);
                }
                if (prop === 'calls') return calls;
                return (...args: unknown[]) => {
                    calls.push([String(prop), args]);
                    return builder;
                };
            },
        }
    );
    return builder as { calls: RecordedCall[] } & PromiseLike<QueryResult>;
};

export const callsOf = (builder: { calls: RecordedCall[] }, method: string) =>
    builder.calls.filter(([m]) => m === method).map(([, args]) => args);

/** Cliente supabase falso: `from` y `rpc` devuelven los builders en cola, en orden */
export const createSupabaseMock = () => {
    const queue: ReturnType<typeof createQueryBuilder>[] = [];
    const next = () => {
        const b = queue.shift();
        if (!b) throw new Error('No hay respuesta de supabase en cola');
        return b;
    };
    return {
        client: { from: vi.fn(() => next()), rpc: vi.fn(() => next()) },
        enqueue: (...results: QueryResult[]) => {
            const builders = results.map(createQueryBuilder);
            queue.push(...builders);
            return builders;
        },
        reset: () => {
            queue.length = 0;
        },
    };
};
