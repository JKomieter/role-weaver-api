import { Router } from "express";
import userRouter from "./userRoutes";
import charactersRouter from "./charactersRoutes";
import conversationsRouter from "./conversationsRoutes";

const router = Router();

router.use('/user', userRouter);

router.use('/characters', charactersRouter);

router.use('/conversations', conversationsRouter);

export default router;