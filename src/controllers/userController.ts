import { NextFunction, Request, Response  } from "express";
import { getUserDailyQuota } from "../services/userServices";


export async function dailyQuota(req: Request, res: Response, next: NextFunction) {
    try {
        const userId = res.locals.userId;
        const { dailyQuota, dailyQuotaLeft } = await getUserDailyQuota(userId);
        res.status(200).json({
            dailyQuota,
            dailyQuotaLeft
        });
    } catch (error) {
        next(error);
    }
}

