import { Router } from "express";
import charactersRouter from "./charactersRoutes";

const router = Router();

router.use('/characters', charactersRouter);

export default router;