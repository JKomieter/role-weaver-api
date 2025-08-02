import { Router } from "express";
import charactersRouter from "./charactersRoutes";
import userRouter from "./userRoutes";
import threadRouter from "./threadRoutes";
import revenuecatWebhookHandler from "../utils/revenuecatWebhookHandler";
import messagingRouter from "./messagingRoutes";
import loreRouter from "./loreRoutes";
import challengeRouter from "./challengeRoutes";

const router = Router();

router.use('/user', userRouter)
router.use('/characters', charactersRouter);
router.use('/thread', threadRouter);
router.post('/webhooks/revenuecat', revenuecatWebhookHandler);
router.use('/messaging', messagingRouter);
router.use('/lores', loreRouter)
router.use('/challenges', challengeRouter)

export default router;