import type { NextAuthConfig } from "next-auth";

/**
 * Edge-safe NextAuth config used by middleware.ts.
 * No Prisma / bcrypt imports here so the middleware bundle can run on the Edge runtime.
 */
export const authConfig = {
  session: { strategy: "jwt" },
  pages: { signIn: "/login", error: "/login" },
  callbacks: {
    async authorized({ auth, request }) {
      const isLoggedIn = !!auth?.user;
      const isOnApp = request.nextUrl.pathname.startsWith("/app");
      if (isOnApp) {
        return isLoggedIn;
      }
      return true;
    },
  },
  providers: [], // providers are attached in lib/auth.ts (Node runtime)
} satisfies NextAuthConfig;
