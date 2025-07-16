import { Router } from "express";
import { dailyQuota, getBoosts } from "../controllers/userController";
import protect from "../config/auth";

const userRouter = Router();

userRouter.use(protect)

userRouter.get("/daily-quota", dailyQuota);

userRouter.get('/boosts', getBoosts);

export default userRouter;