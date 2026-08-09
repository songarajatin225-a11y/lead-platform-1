import type { NextConfig } from 'next';

/**
 * Static-export build for GitHub Pages.
 *
 * GitHub Pages serves files and nothing else — no Node runtime — so the app
 * is exported to plain HTML/CSS/JS and talks to Supabase directly from the
 * browser. Access control is unaffected: it was never enforced in middleware
 * or server actions, only in Postgres Row Level Security, which applies to
 * browser requests exactly as it did to server ones.
 *
 * BASE PATH
 * A project site is served from https://<user>.github.io/<repo>/, so every
 * asset and route must be prefixed with the repository name. `next/link` and
 * `next/image` apply `basePath` automatically; anything written as a literal
 * string (the web manifest, the service worker, fetches) does not — those read
 * NEXT_PUBLIC_BASE_PATH instead. Set it empty for a custom domain or a user
 * site, where the app is served from the root.
 */
const basePath = process.env.NEXT_PUBLIC_BASE_PATH ?? '';

const nextConfig: NextConfig = {
  output: 'export',

  basePath,
  assetPrefix: basePath || undefined,

  // Trailing slashes make the export emit `leads/index.html` rather than
  // `leads.html`, which is what GitHub Pages resolves for a directory URL.
  trailingSlash: true,

  // The Image Optimization API needs a server. Static export requires the
  // loader to be disabled; our images are two small SVGs, so nothing is lost.
  images: { unoptimized: true },

  eslint: { ignoreDuringBuilds: false },
  typescript: { ignoreBuildErrors: false },
};

export default nextConfig;
