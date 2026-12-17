/**
 * Fake Supabase client for tests. Every chained call is recorded and the
 * awaited result comes from a handler set by each test. No network I/O.
 */
export interface Op {
    method: string;
    args: unknown[];
}
export interface Call {
    table: string;
    ops: Op[];
}
export interface Result {
    data?: unknown;
    count?: number | null;
    error?: unknown;
}
type Handler = (call: Call) => Result | Promise<Result>;

export const calls: Call[] = [];
let handler: Handler = () => ({ data: null, error: null });

export const setHandler = (fn: Handler) => {
    handler = fn;
};

export const resetSupabase = () => {
    calls.length = 0;
    handler = () => ({ data: null, error: null });
};

/** Returns the args of the first recorded op with that method in a call */
export const opArgs = (call: Call | undefined, method: string): unknown[] | undefined =>
    call?.ops.find((o) => o.method === method)?.args;

const makeBuilder = (table: string) => {
    const call: Call = { table, ops: [] };
    calls.push(call);
    const proxy: object = new Proxy(
        {},
        {
            get(_target, prop) {
                if (typeof prop === 'symbol') return undefined;
                if (prop === 'then') {
                    return (resolve: (v: unknown) => unknown, reject: (e: unknown) => unknown) =>
                        Promise.resolve(handler(call)).then(resolve, reject);
                }
                return (...args: unknown[]) => {
                    call.ops.push({ method: prop, args });
                    return proxy;
                };
            },
        }
    );
    return proxy;
};

export const fakeSupabase = {
    from: (table: string) => makeBuilder(table),
};
