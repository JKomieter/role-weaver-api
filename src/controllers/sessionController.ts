import { NextFunction, Request, Response } from "express";
import { selectSession, selectSessionMessages } from "../services/sessionServices";


export async function getSession(req: Request, res: Response, next: NextFunction) {
    try {
        const { sessionId } = req.params;
        const session = await selectSession(sessionId);
        const messages = await selectSessionMessages(sessionId);
        res.status(200).json({
            session,
            messages
        });
    } catch (error) {
        next(error);
    }
}

