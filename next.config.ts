import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  async headers() {
    // Fire Stick app for the Downloader app: serve it as an APK, not as a generic file.
    return [
      {
        source: '/screentoipad.apk',
        headers: [
          { key: 'Content-Type', value: 'application/vnd.android.package-archive' },
          { key: 'Content-Disposition', value: 'attachment; filename="screentoipad.apk"' },
          { key: 'Cache-Control', value: 'no-cache' },
        ],
      },
    ];
  },
  async redirects() {
    // El arreglo de mayúsculas (/cumple-abi → /cumple-Abi) vive en middleware.ts:
    // estos redirects no distinguen mayúsculas y harían un loop.
    return [
      { source: '/cumple-abbie', destination: '/cumple-Abi', permanent: false },
    ];
  },
  images: {
    remotePatterns: [
      {
        protocol: 'https',
        hostname: '**.unsplash.com',
      },
      {
        protocol: 'https',
        hostname: '**.r2.dev',
      },
      {
        protocol: 'https',
        hostname: '**.r2.cloudflarestorage.com',
      },
      {
        protocol: 'https',
        hostname: 'recorrido360.mx',
      },
      {
        protocol: 'https',
        hostname: 'api.onedrive.com',
      },
      {
        protocol: 'https',
        hostname: '**.onedrive.com',
      },
      {
        protocol: 'https',
        hostname: '1drv.ms',
      },
    ],
  },
};

export default nextConfig;
