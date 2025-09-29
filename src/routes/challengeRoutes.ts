import { Router } from "express";
import { body, param } from "express-validator";
import { answerChallenge, getAllChallenges, getChallenge, getChallengeAttempt, getChallengeAttempts } from "../controllers/challengeController";
import protect from "../config/auth";

const challengeRouter = Router();

challengeRouter.use(protect);

challengeRouter.get(
    '/all',
    getAllChallenges
);

challengeRouter.get(
    '/attempts',
    getChallengeAttempts
);

challengeRouter.get(
    '/:id',
    param('id').isUUID(),
    getChallenge
)

challengeRouter.get(
    '/attempt/:id',
    param('id').isUUID(),
    getChallengeAttempt
)

challengeRouter.post(
    '/:id/answer',
    param('id').isUUID(),
    body('isCorrect').isBoolean(),
    body('characterId').isUUID(),
    answerChallenge
);


export default challengeRouter;