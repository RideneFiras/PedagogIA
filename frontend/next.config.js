/** @type {import('next').NextConfig} */
const nextConfig = {
  reactStrictMode: true,
  images: {
    // Supabase Storage public URLs. Pattern covers any Supabase project
    // subdomain (`<project-ref>.supabase.co`). One entry per bucket so we
    // don't accidentally widen access to arbitrary paths.
    remotePatterns: [
      {
        protocol: "https",
        hostname: "*.supabase.co",
        pathname: "/storage/v1/object/public/avatars/**",
      },
      {
        protocol: "https",
        hostname: "*.supabase.co",
        pathname: "/storage/v1/object/public/post-attachments/**",
      },
    ],
  },
};

module.exports = nextConfig;
