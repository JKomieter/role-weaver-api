import { NextFunction, Request, Response } from "express";
import { AuthorizationError } from "../middleware/errorHandler";
import supabase from "../db/client";


export default async function protect(re: Request, res: Response, next: NextFunction) {
   try {
    // get token from headers
    const token = re.headers.authorization?.split(' ')[1];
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

    // continue to next middleware
    next();
   } catch (error) {
        next(error)
   }
}