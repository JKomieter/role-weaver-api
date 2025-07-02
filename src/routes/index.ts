import { Router } from "express";
import charactersRouter from "./charactersRoutes";
import userRouter from "./userRoutes";

const router = Router();

router.use('/users', userRouter)
router.use('/characters', charactersRouter);

export default router;