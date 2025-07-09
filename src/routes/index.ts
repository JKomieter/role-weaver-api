import { Router } from "express";
import charactersRouter from "./charactersRoutes";
import userRouter from "./userRoutes";
import threadRouter from "./threadRoutes";

const router = Router();

router.use('/users', userRouter)
router.use('/characters', charactersRouter);
router.use('/threads', threadRouter);

export default router;