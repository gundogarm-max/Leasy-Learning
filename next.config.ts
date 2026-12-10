import type { NextConfig } from "next";

const confidentialRoutes = ["/invite/:path*", "/auth/:path*", "/sign-in", "/login", "/register", "/accept-invitation", "/reset-password"];
const config: NextConfig = {
  async headers() {
    return confidentialRoutes.map((source) => ({
      source,
      headers: [
        { key: "Referrer-Policy", value: "no-referrer" },
        { key: "Cache-Control", value: "private, no-store" },
      ],
    }));
  },
};

export default config;
