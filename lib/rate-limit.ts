import { Redis } from "@upstash/redis";
import { Ratelimit } from "@upstash/ratelimit";
import { NextResponse } from "next/server";

const redis = Redis.fromEnv();

/* =========================================================
   IDEABULB ENVIRONMENT CONFIGURATION
   ========================================================= */

const isDevelopment =
  process.env.NODE_ENV === "development";

const environment = isDevelopment
  ? "development"
  : "production";

/* =========================================================
   IDEABULB API RATE LIMITS

   Development:
   Think: 100 requests per hour
   Physical Connection: 100 requests per hour
   Digital Connection: 100 requests per hour

   Production:
   Think: 20 requests per hour
   Physical Connection: 10 requests per hour
   Digital Connection: 10 requests per hour
   ========================================================= */

const limits = {
  think: isDevelopment ? 100 : 20,

  communities: isDevelopment ? 100 : 10,

  digitalCommunities: isDevelopment ? 100 : 10,
};

/* =========================================================
   RATE LIMITERS
   ========================================================= */

const limiters = {
  think: new Ratelimit({
    redis,
    limiter: Ratelimit.slidingWindow(
      limits.think,
      "1 h"
    ),
    prefix: isDevelopment
      ? "ideabulb:development:think"
      : "ideabulb:think",
    analytics: false,
    timeout: 0,
  }),

  communities: new Ratelimit({
    redis,
    limiter: Ratelimit.slidingWindow(
      limits.communities,
      "1 h"
    ),
    prefix: isDevelopment
      ? "ideabulb:development:communities"
      : "ideabulb:communities",
    analytics: false,
    timeout: 0,
  }),

  digitalCommunities: new Ratelimit({
    redis,
    limiter: Ratelimit.slidingWindow(
      limits.digitalCommunities,
      "1 h"
    ),
    prefix: isDevelopment
      ? "ideabulb:development:digital-communities"
      : "ideabulb:digital-communities",
    analytics: false,
    timeout: 0,
  }),
};

type ApiService = keyof typeof limiters;

/* =========================================================
   REQUEST IDENTIFICATION
   ========================================================= */

function getClientIdentifier(request: Request) {
  if (process.env.VERCEL === "1") {
    const forwardedFor = request.headers.get(
      "x-vercel-forwarded-for"
    );

    if (forwardedFor) {
      return forwardedFor.split(",")[0].trim();
    }

    return "unknown-client";
  }

  return "local-development";
}

/* =========================================================
   RATE LIMIT CHECK
   ========================================================= */

export async function checkRateLimit(
  request: Request,
  service: ApiService
): Promise<NextResponse | null> {
  try {
    const identifier =
      getClientIdentifier(request);

    const result = await limiters[service].limit(
      identifier
    );

    /* DEVELOPMENT LOGGING */

    if (isDevelopment) {
      console.log("IdeaBulb rate limit:", {
        environment,
        service,
        limit: result.limit,
        remaining: result.remaining,
        allowed: result.success,
      });
    }

    /* ALLOW REQUEST */

    if (result.success) {
      return null;
    }

    /* CALCULATE RETRY TIME */

    const retryAfter = Math.max(
      1,
      Math.ceil(
        (result.reset - Date.now()) / 1000
      )
    );

    const retryMinutes = Math.ceil(
      retryAfter / 60
    );

    /* RATE LIMIT RESPONSE */

    return NextResponse.json(
      {
        error:
          `You have reached your hourly IdeaBulb usage limit. Please try again in approximately ${retryMinutes} minute(s).`,

        rateLimited: true,

        retryAfter,

        limit: result.limit,

        remaining: 0,
      },
      {
        status: 429,

        headers: {
          "Retry-After": String(retryAfter),

          "X-RateLimit-Limit": String(
            result.limit
          ),

          "X-RateLimit-Remaining": "0",

          "X-RateLimit-Reset": String(
            Math.ceil(result.reset / 1000)
          ),
        },
      }
    );
  } catch {
    console.error(
      "IDEABULB rate-limit service unavailable."
    );

    return NextResponse.json(
      {
        error:
          "IdeaBulb is temporarily unavailable. Please try again shortly.",
      },
      {
        status: 503,
      }
    );
  }
}