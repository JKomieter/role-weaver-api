import { NextFunction, Request, Response  } from "express";
import { getUserBoosts, getUserDailyQuota } from "../services/userServices";
import supabase from "../db/client";


export async function dailyQuota(req: Request, res: Response, next: NextFunction) {
    try {
        const userId = res.locals.userId;
        const { dailyQuota, dailyQuotaLeft } = await getUserDailyQuota(userId);
        res.status(200).json({
            dailyQuota,
            dailyQuotaLeft
        });
    } catch (error) {
        if (!res.headersSent) next(error);;
    }
}

export async function getBoosts(req: Request, res: Response, next: NextFunction) {
    try {
        const userId = res.locals.userId;
        const boosts = await getUserBoosts(userId);
        res.status(200).json(boosts);
    } catch (error) {
        if (!res.headersSent) next(error);;
    }
}

