import { NextFunction, Request, Response } from "express";
import { getUserCurrentFreeTurns } from "../services/userServices";

/**
 * This endpoint retrieves the current number of free turns a user has.
 * It fetches the user's current free turns from the database and returns it.
 * @param req 
 * @param res 
 * @param next 
 */
export async function getCurrentFreeTurns(req: Request, res: Response, next: NextFunction) {
    try {
        const userId = res.locals.userId;
        
        // get the current free turns for the user
        const currentFreeTurns = await getUserCurrentFreeTurns(userId);
        // send the current free turns as response
        res.status(200).json({
            success: true,
            data: {
                currentFreeTurns
            }
        });
    } catch (error) {
        next(error);
    }
}

