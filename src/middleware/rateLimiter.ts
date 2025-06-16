import { Request, Response, NextFunction } from "express";
import * as Sentry from "@sentry/node";
import requestIp from "request-ip";
import { ratelimit } from "../config/redis";

export default async function redisRateLimiter(req: Request, res: Response, next: NextFunction) {
    // get ip address
    const ip: string = requestIp.getClientIp(req) ?? req.headers["x-forwarded-for"] as string ?? req.connection.remoteAddress ?? req.socket.remoteAddress;
    const { success, reset } = await ratelimit.limit(ip); // Check request limit
    if (!success) { // Too many requests
        Sentry.captureMessage("Rate limit exceeded", "warning");
        const retryAfter = Math.floor((reset - Date.now()) / 1000);
        res
            .status(429)
            .set("Retry-After", String(retryAfter))
            .json({ error: "Too many requests. Please try again later." });
    }
    next();
}