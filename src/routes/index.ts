import { Router } from "express";
import charactersRouter from "./charactersRoutes";
import userRouter from "./userRoutes";
import sessionRouter from "./sessionRoutes";

const router = Router();

router.use('/users', userRouter)
router.use('/characters', charactersRouter);
router.use('/sessions', sessionRouter);

export default router;