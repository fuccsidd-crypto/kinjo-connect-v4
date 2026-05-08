// Better Auth configuration. Phase 0 = email magic-link only.
// Phase 1+: phone OTP added as a verified-provider trust upgrade
// using the same auth instance (no rewrite path).

import { betterAuth } from "better-auth";
import { magicLink } from "better-auth/plugins";
import { prismaAdapter } from "better-auth/adapters/prisma";
import { prisma } from "./db";
import { env } from "./env";

export const auth = betterAuth({
  database: prismaAdapter(prisma, { provider: "postgresql" }),
  secret: env.AUTH_SECRET,
  baseURL: env.APP_URL,
  user: {
    additionalFields: {
      displayName:       { type: "string", required: false, defaultValue: null },
      preferredLanguage: { type: "string", required: false, defaultValue: "ja" },
      phone:             { type: "string", required: false, defaultValue: null },
      phoneVerified:     { type: "boolean", required: false, defaultValue: false },
    },
  },
  plugins: [
    magicLink({
      sendMagicLink: async ({ email, url }) => {
        // Phase 0: log to console in dev. Phase 1: wire transactional email
        // (Resend/Postmark) and remove the dev-only branch.
        if (env.NODE_ENV === "production") {
          throw new Error(
            "Magic-link email provider not configured. Wire Resend/Postmark before going to production.",
          );
        }
        // eslint-disable-next-line no-console
        console.log(`\n[magic-link] to=${email}\n              url=${url}\n`);
      },
    }),
  ],
});

export type Auth = typeof auth;
