import type { NextConfig } from "next";
import createNextIntlPlugin from "next-intl/plugin";

const withNextIntl = createNextIntlPlugin("./src/i18n/request.ts");

const nextConfig: NextConfig = {
  // aset situs & gambar upload ada di Cloudinary (src/lib/site-assets.ts), dipakai juga oleh next/image
  images: {
    remotePatterns: [{ protocol: "https", hostname: "res.cloudinary.com", pathname: "/pbzbhdg3/**" }],
  },
};

export default withNextIntl(nextConfig);
