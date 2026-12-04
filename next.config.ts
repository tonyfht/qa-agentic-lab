import path from 'node:path'
import type { NextConfig } from 'next'

const isDev = process.env.NODE_ENV !== 'production'

// SEC-001. 'unsafe-inline' is needed by the inline scripts Next.js emits; a nonce-based CSP would remove it at the
// cost of making every page dynamic (accepted ZAP alert, see compliance/zap-aceptadas.json). 'unsafe-eval' only in dev
// (hot reload).
const csp = [
  "default-src 'self'",
  `script-src 'self' 'unsafe-inline'${isDev ? " 'unsafe-eval'" : ''}`,
  "style-src 'self' 'unsafe-inline'",
  "img-src 'self' data:",
  "font-src 'self'",
  "connect-src 'self'",
  "frame-ancestors 'none'",
  "base-uri 'self'",
  "form-action 'self'",
  "object-src 'none'",
].join('; ')

export const SECURITY_HEADERS = [
  { key: 'Content-Security-Policy', value: csp },
  { key: 'X-Content-Type-Options', value: 'nosniff' },
  { key: 'X-Frame-Options', value: 'DENY' },
  { key: 'Referrer-Policy', value: 'strict-origin-when-cross-origin' },
  { key: 'Permissions-Policy', value: 'camera=(), microphone=(), geolocation=()' },
  // Cross-origin isolation: the store loads nothing from other origins, so it can refuse to share and to be shared.
  { key: 'Cross-Origin-Opener-Policy', value: 'same-origin' },
  { key: 'Cross-Origin-Resource-Policy', value: 'same-origin' },
  { key: 'Cross-Origin-Embedder-Policy', value: 'require-corp' },
]

const nextConfig: NextConfig = {
  // Explicit root: the repo also contains tooling folders that Turbopack must not treat as workspaces.
  turbopack: { root: path.resolve(__dirname) },
  poweredByHeader: false,
  // QA-067: an agent-run `next build` must not stop halfway to suggest an upgrade, or the demo setup would not be one
  // command. Vulnerable dependencies are still caught by the security stage (npm audit) and Dependabot.
  experimental: { agentUpgrade: false },
  // EXP-006: local photos only, served as WebP in the sizes the grids use (no remote patterns: no third parties).
  images: {
    formats: ['image/webp'],
    deviceSizes: [640, 828, 1080, 1280, 1600],
    imageSizes: [48, 80, 160, 240, 320, 480],
  },
  async headers() {
    return [{ source: '/:path*', headers: SECURITY_HEADERS }]
  },
}

export default nextConfig
