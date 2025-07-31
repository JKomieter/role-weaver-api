import { NextFunction, Request, Response } from "express";
import supabase from "../db/client";
import { render } from "@react-email/render";
import StripeWelcomeEmail from "../emails/Test";
import { Resend } from "resend";
import {config} from "dotenv"
config()

const resend = new Resend(process.env.RESEND_API_KEY!);

export async function waitlist(req: Request, res: Response, next: NextFunction) {
    try {
        const { email } = req.body;
        await supabase.from('waitlist')
            .insert({
                email,
            });

        // send confirmation email
        const html = await render(StripeWelcomeEmail());
        const { data, error } = await resend.emails.send({
            from: "Acme <joelkomieter5@gmail.com>",
            to: [email],
            subject: "hello world",
            html
        });
        console.log(data, error);
        res.status(200).json({
            message: 'Successfully added to waitlist',
        });
    } catch (error) {
        next(error);
    }
}