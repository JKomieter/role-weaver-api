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
        await supabase.from('waitlist')
            .insert({
                email,
            });

        // send confirmation email
        const html = await render(WaitlistEmail({
            email, 
            name
        }));
        const { data, error } = await resend.emails.send({
            from: "Role Weaver <info@weaververse.com>",
            to: [email],
            subject: "Your Place is Secured in Weaververse",
            html
        });
        console.log(data, error)
        res.status(200).json({
            message: 'Successfully added to waitlist',
        });
    } catch (error) {
        next(error);
    }
}