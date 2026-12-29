import { fileURLToPath } from 'node:url';
import type { NextConfig } from 'next';

const vercel = process.env.WORKSPACE_TARGET === 'vercel' || process.env.VERCEL === '1';

const nextConfig: NextConfig = vercel ? {
  env: { WORKSPACE_TARGET: 'vercel' },
  webpack(config, { webpack, isServer }) {
    if (isServer) {
      config.plugins.push(new webpack.NormalModuleReplacementPlugin(
        /^cloudflare:workers$/,
        fileURLToPath(new URL('./lib/platform/vercel-bindings.ts', import.meta.url)),
      ));
    }
    return config;
  },
  // A directory URL without the trailing slash resolves game resources against /apps/.
  async redirects() {
    return [{
      source: '/apps/xilizhuang-koutou',
      destination: '/apps/xilizhuang-koutou/index.html',
      permanent: false,
    }];
  },
  async rewrites() {
    return {
      beforeFiles: [{
        source: '/apps/xilizhuang-koutou/index.html',
        has: [{ type: 'query', key: 'map', value: '(sandbox|flight|kite)' }],
        destination: '/apps/xilizhuang-koutou/live.html',
      }, {
        source: '/apps/xilizhuang-koutou/index.html',
        missing: [{ type: 'query', key: 'map' }],
        destination: '/apps/xilizhuang-koutou/bell.html',
      }],
      afterFiles: [
        { source: '/apps/pocket-arcade-ten/rogue', destination: '/apps/pocket-arcade-ten/rogue/index.html' },
        { source: '/signin-with-chatgpt', destination: '/auth/workspace?action=signin' },
        { source: '/signout-with-chatgpt', destination: '/auth/workspace?action=signout' },
      ],
      fallback: [],
    };
  },
} : {};

export default nextConfig;
