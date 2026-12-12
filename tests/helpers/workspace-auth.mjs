import { readFileSync } from 'node:fs';
import { runInNewContext } from 'node:vm';
import { createServerClient } from '@supabase/ssr';
import ts from 'typescript';

const sources = new Map();
function load(file, env, imports) {
  if (!sources.has(file)) {
    const source = readFileSync(new URL('../../' + file + '.ts', import.meta.url), 'utf8');
    sources.set(file, ts.transpileModule(source, { compilerOptions: {
      target: ts.ScriptTarget.ES2022, module: ts.ModuleKind.CommonJS,
    }}).outputText);
  }
  const exports = {};
  runInNewContext(sources.get(file), {
    exports, URL, Response, process: { env },
    require(id) {
      if (!(id in imports)) throw Error('Unexpected import: ' + id);
      return imports[id];
    },
  }, {filename: file});
  return exports;
}

export const origin = 'https://workspace.test';
export const owner = {
  id: '6c578ec5-1cd9-461f-a8c9-07d9f202867a',
  email: 'owner@example.invalid', email_confirmed_at: '2026-12-11T10:45:00Z',
};

export function member(number) {
  const id = 'cdc6db45-71d3-43f8-907e-' + String(number).padStart(12, '0');
  const email = 'member' + number + '@example.invalid';
  return {
    id, email, email_confirmed_at: owner.email_confirmed_at, user_metadata: {name: 'same name'},
    identities: [{
      id: 'provider-subject-' + number, provider: 'custom:chatgpt', user_id: id,
      identity_data: {email, email_verified: true},
    }],
  };
}

export function authFixture({chatgpt = false, env = {}, user = owner, tokenError, logoutError} = {}) {
  const config = {
    NODE_ENV: 'production', WORKSPACE_TARGET: 'vercel', WORKSPACE_OWNER_EMAIL: owner.email,
    SUPABASE_URL: 'https://instance.test', SUPABASE_PUBLISHABLE_KEY: 'test',
    ...(chatgpt ? {WORKSPACE_OWNER_ID: owner.id, WORKSPACE_CHATGPT_CALLBACK_URL: origin + '/auth/workspace/callback'} : {}),
    ...env,
  };
  const calls = [], entries = new Map();
  const jar = {
    getAll: () => [...entries.values()], get: name => entries.get(name),
    set(name, value, options) {
      if (options.maxAge === 0 || value === '') entries.delete(name);
      else entries.set(name, {name, value, options});
    },
  };
  const imports = {
    'next/headers': {cookies: async () => jar},
    '@supabase/ssr': {createServerClient(url, key, options) {
      // Exercise the locked Supabase SSR client including its real PKCE and cookie code.
      return createServerClient(url, key, {...options, global: {fetch: async (input, init) => {
        const destination = new URL(input);
        const endpoint = destination.pathname;
        calls.push({endpoint, query: destination.searchParams, body: init.body ? JSON.parse(init.body) : null});
        if (endpoint === '/auth/v1/user') return Response.json(user);
        if (endpoint === '/auth/v1/logout') {
          return logoutError ? Response.json({message: 'signout failed'}, {status: 400}) : new Response(null, {status: 204});
        }
        if (endpoint !== '/auth/v1/token') throw Error('Unexpected SDK call: ' + endpoint);
        if (tokenError) return Response.json({message: 'login failed'}, {status: 400});
        return Response.json({user, access_token: 'test-only', refresh_token: 'test-only', expires_in: 3600, token_type: 'bearer'});
      }}});
    }},
  };
  const platform = load('lib/platform/supabase-auth', config, imports);
  imports['@/lib/platform/supabase-auth'] = platform;
  const login = load('app/auth/workspace/login', config, imports);
  imports['../login'] = imports['./login'] = login;
  imports['../screen'] = imports['./screen'] = load('app/auth/workspace/screen', config, imports);
  const route = load('app/auth/workspace/route', config, imports);
  const callback = load('app/auth/workspace/callback/route', config, imports);

  return {
    route, callback, platform, login, entries, calls,
    get(action, path = '/') {
      return route.GET(new Request(origin + '/auth/workspace?' + new URLSearchParams({action, return_to: path})));
    },
    post(action, form = {}, headers = {}) {
      return route.POST(new Request(origin + '/auth/workspace?action=' + action, {
        method: 'POST', headers: {origin, ...headers}, body: new URLSearchParams(form),
      }));
    },
    complete(params) {
      return callback.GET(new Request(origin + '/auth/workspace/callback?' + new URLSearchParams(params)));
    },
  };
}
