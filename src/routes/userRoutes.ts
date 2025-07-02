import { Router } from "express";
import { dailyQuota } from "../controllers/userController";

const userRouter = Router();

userRouter.get("/daily-quota", dailyQuota);

export default userRouter;