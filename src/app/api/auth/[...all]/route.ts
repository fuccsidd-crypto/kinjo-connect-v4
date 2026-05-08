// Better Auth catch-all handler. All Better Auth client calls land here
// (sign-in, magic-link verify, sign-out, session, etc).

import { auth } from "@/lib/auth";
import { toNextJsHandler } from "better-auth/next-js";

export const { GET, POST } = toNextJsHandler(auth);
