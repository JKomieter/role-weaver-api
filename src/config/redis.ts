import { Redis } from '@upstash/redis'
import { Ratelimit } from "@upstash/ratelimit";
import dotenv from 'dotenv'
import envConfig from './envConfig';

dotenv.config()

const redis = new Redis({
    url: 'https://glorious-foxhound-42488.upstash.io',
    token: envConfig.upstashToken,
})

const ratelimit = new Ratelimit({
    redis: redis,
    limiter: Ratelimit.slidingWindow(10, "10 s"), // 15 request per 30 seconds
    analytics: true, // Enable analytics
    prefix: "@upstash/ratelimit", // Custom prefix
});

export { redis, ratelimit }