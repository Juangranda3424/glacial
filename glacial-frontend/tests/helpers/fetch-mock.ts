import { vi } from 'vitest';

export interface RecordedCall {
  method: string;
  url: string;
  path: string;
  headers: Record<string, string>;
  body: unknown;
  credentials?: RequestCredentials;
}

type Reply = unknown | ((call: RecordedCall) => unknown);

interface Route {
  method: string;
  path: string | RegExp;
  reply: Reply;
}

export function jsonResponse(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'content-type': 'application/json' },
  });
}

/** Reply sentinel producing an empty 204 response. */
export const NO_CONTENT = Symbol('no-content');

/** Marks a reply as an error response with the given HTTP status. */
export class Fail {
  constructor(
    public status: number,
    public body: unknown = { message: 'failure' },
  ) {}
}

export class FetchMock {
  routes: Route[] = [];
  calls: RecordedCall[] = [];
  fn = vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => this.handle(input, init));

  on(method: string, path: string | RegExp, reply: Reply = {}) {
    // Later registrations win, so tests can override defaults.
    this.routes.unshift({ method: method.toUpperCase(), path, reply });
    return this;
  }

  install() {
    vi.stubGlobal('fetch', this.fn);
    return this;
  }

  callsTo(method: string, path: string | RegExp) {
    return this.calls.filter((c) => c.method === method.toUpperCase() && matches(path, c.path));
  }

  private async handle(input: RequestInfo | URL, init?: RequestInit): Promise<Response> {
    const url = String(input);
    const method = (init?.method ?? 'GET').toUpperCase();
    const path = url.split('?')[0] as string;
    const headers = (init?.headers ?? {}) as Record<string, string>;
    const call: RecordedCall = {
      method,
      url,
      path,
      headers,
      body: typeof init?.body === 'string' ? JSON.parse(init.body) : undefined,
      credentials: init?.credentials,
    };
    this.calls.push(call);
    const route = this.routes.find((r) => r.method === method && matches(r.path, path));
    if (!route) return jsonResponse({ message: `No mock for ${method} ${path}` }, 404);
    const value = typeof route.reply === 'function' ? await (route.reply as (c: RecordedCall) => unknown)(call) : route.reply;
    if (value instanceof Response) return value;
    if (value instanceof Fail) return jsonResponse(value.body, value.status);
    if (value === NO_CONTENT) return new Response(null, { status: 204 });
    return jsonResponse(value);
  }
}

function matches(pattern: string | RegExp, path: string) {
  return typeof pattern === 'string' ? pattern === path : pattern.test(path);
}

export async function settle(times = 8) {
  for (let i = 0; i < times; i++) {
    await new Promise((resolve) => setTimeout(resolve, 0));
  }
}
