import { Router } from "express";
import { body, param } from "express-validator";
import { answerChallenge, getChallenge, getUserChallenge } from "../controllers/challengeController";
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

challengeRouter.post(
    '/:id/answer',
    param('id').isUUID(),
    body('isCorrect').isBoolean(),
    answerChallenge
)

export default challengeRouter;