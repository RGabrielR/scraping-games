/** @type {import('next').NextConfig} */
const nextConfig = {
  ...(process.env.NEXT_PUBLIC_STATIC_GAME === "true" ? { output: "export" } : {}),
  experimental: {
    appDir: true,
  },
  webpack: (config, { isServer }) => {
    if (!isServer) {
      config.resolve.fallback = {
        ...config.resolve.fallback,
        buffer: require.resolve("buffer/"),
      };
    }
    return config;
  },
  images: {
    unoptimized: process.env.NEXT_PUBLIC_STATIC_GAME === "true",
    domains: [
      "votaciones.hcdn.gob.ar",
      "senado.gob.ar",
      "www.senado.gob.ar",
      "encrypted-tbn0.gstatic.com",
      "encrypted-tbn1.gstatic.com",
      "encrypted-tbn2.gstatic.com",
      "encrypted-tbn3.gstatic.com",
      "img.freepik.com",
      "pixabay.com",
      "upload.wikimedia.org",
      "imgar.zonapropcdn.com",
    ],
  },
};

module.exports = nextConfig;
