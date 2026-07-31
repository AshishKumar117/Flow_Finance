import NextAuth from "next-auth";
import Credentials from "next-auth/providers/credentials";
import Google from "next-auth/providers/google";
import { z } from "zod";
import bcrypt from "bcryptjs";
import { db } from "@/lib/db";
import { authConfig } from "@/lib/auth.config";

export const { handlers, auth, signIn, signOut } = NextAuth({
  ...authConfig,
  providers: [
    Google({
      clientId: process.env.GOOGLE_CLIENT_ID,
      clientSecret: process.env.GOOGLE_CLIENT_SECRET,
      allowDangerousEmailAccountLinking: true,
    }),
    Credentials({
      name: "email",
      credentials: {
        email: { label: "Email", type: "email" },
        password: { label: "Password", type: "password" },
      },
      async authorize(credentials) {
        const parsed = z
          .object({ email: z.string().email(), password: z.string().min(6) })
          .safeParse(credentials);
        if (!parsed.success) return null;

        const user = await db.user.findUnique({
          where: { email: parsed.data.email.toLowerCase() },
        });
        if (!user?.hashedPassword) return null;

        const valid = await bcrypt.compare(parsed.data.password, user.hashedPassword);
        if (!valid) return null;

        return { id: user.id, name: user.name, email: user.email, image: user.image };
      },
    }),
  ],
  callbacks: {
    async signIn({ user, account }) {
      // First-time Google login: create a local account for the OAuth user.
      if (account?.provider === "google" && user.email) {
        const existing = await db.user.findUnique({ where: { email: user.email.toLowerCase() } });
        if (!existing) {
          await db.user.create({
            data: {
              email: user.email.toLowerCase(),
              name: user.name,
              image: user.image,
            },
          });
        }
      }
      return true;
    },
    async jwt({ token, user, account }) {
      if (user?.id && account?.provider === "credentials") {
        token.id = user.id;
      }
      // Load fresh profile from the DB so currency/onboarding state is always current.
      const email = (token.email ?? user?.email)?.toLowerCase();
      let dbUser = null;
      if (email) {
        dbUser = await db.user.findUnique({
          where: { email },
          select: { id: true, currency: true, onboarded: true, name: true, image: true },
        });
        if (dbUser) {
          token.id = dbUser.id;
          token.currency = dbUser.currency;
          token.onboarded = dbUser.onboarded;
          token.name = dbUser.name ?? token.name;
          token.picture = dbUser.image ?? token.picture;
        }
      }
      // Expose a stable `user` object so the Edge middleware can authorize requests.
      if (dbUser || token.id) {
        token.user = {
          id: dbUser?.id ?? (token.id as string),
          name: dbUser?.name ?? null,
          email: email ?? null,
          image: dbUser?.image ?? null,
        };
      }
      return token;
    },
    async session({ session, token }) {
      if (token.id) session.user.id = token.id as string;
      if (token.currency) session.user.currency = token.currency as string;
      if (typeof token.onboarded === "boolean") session.user.onboarded = token.onboarded;
      return session;
    },
  },
});
