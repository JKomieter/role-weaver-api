import { NextFunction, Response, Request } from "express";
import supabase from "../db/client";


export async function waitlist(req: Request, res: Response, next: NextFunction) {
    try {
        const { email, name } = req.body;
        await supabase.from('waitlist')
            .insert({
                email,
                name: name || null,
            });

            // send confirmation email

        res.status(200).json({
            message: 'Successfully added to waitlist',
        });
    } catch (error) {
        next(error);
    }
}