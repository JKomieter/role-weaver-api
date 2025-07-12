import { NextFunction, Request, Response } from "express";
import { AuthorizationError } from "../middleware/errorHandler";
import supabase from "../db/client";
import * as Sentry from '@sentry/node';

export default async function protect(req: Request, res: Response, next: NextFunction) {
    try {
        // get token from headers
        const token = req.headers.authorization?.split(' ')[1];
        if (!token) {
            throw new AuthorizationError("No token provided");
        }
        // get user from supabase with token
        const { data: { user } } = await supabase.auth.getUser(token);
        if (!user) {
            throw new AuthorizationError("Invalid token");
        }
        // attach user to request
        res.locals.userId = user.id;
        res.locals.userEmail = user.email;
        console.log(`Authenticated user: ${user.email} with ID: ${user.id}`);
        console.log(`User is going to access: ${req.originalUrl}`);

        // Log the authentication event to Sentry
        Sentry.addBreadcrumb({
            category: 'auth',
            message: `Authenticated user: ${user.email} with ID: ${user.id}`,
            level: 'info',
        });

        // continue to next middleware
        next();
    } catch (error) {
        res.status(403).json({
            success: false,
            message: error instanceof Error ? error.message : 'Authentication failed'
        });
        return;
    }
}