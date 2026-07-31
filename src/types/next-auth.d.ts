import type { DefaultSession } from "next-auth";

declare module "next-auth" {
  interface Session {
    user: {
      id: string;
      currency?: string;
      onboarded?: boolean;
    } & DefaultSession["user"];
  }
}
