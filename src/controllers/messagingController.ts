import { NextFunction, Request, Response } from "express";
import supabase from "../db/client";
import { render } from "@react-email/render";
import { WaitlistEmail } from "../emails/waitlist";
import { Resend } from "resend";
import {config} from "dotenv"
config()

const resend = new Resend(process.env.RESEND_API_KEY!);

export async function waitlist(req: Request, res: Response, next: NextFunction) {
    try {
        const { email, name } = req.body;
        const {error} = await supabase.from('waitlist')
            .insert({
                email,
                name
            });
        if (error) {
            throw error;
        }

        // send confirmation email
        const html = await render(WaitlistEmail({
            email, 
            name: name.charAt(0).toUpperCase() + name.slice(1).toLowerCase()
        }));
        await resend.emails.send({
            from: "Role Weaver <info@weaververse.com>",
            to: [email],
            subject: "Your Place is Secured in Weaververse",
            html
        });
        res.status(200).json({
            message: 'Successfully added to waitlist',
        });
    } catch (error) {
        if (!res.headersSent) next(error);;
    }
}