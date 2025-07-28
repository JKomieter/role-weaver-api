import { Router } from "express";
import { param } from "express-validator";
import { getChallenge, getUserChallenge } from "../controllers/challengeController";
import protect from "../config/auth";

const challengeRouter = Router();

challengeRouter.use(protect);

challengeRouter.get(
    '/:id',
    param('id').isUUID(),
    getChallenge
)

challengeRouter.get(
    '/user-challenge/:id',
    param('id').isUUID(),
    getUserChallenge
)

export default challengeRouter;