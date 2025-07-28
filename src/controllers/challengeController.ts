import { Request, Response, NextFunction } from 'express';
import { answerProphecyRebuild, answerRedactedDossier, answerSystemBreach, insertUserChallenge, selectChallenge, selectUserChallenge } from '../services/challengeServices';
import { ChallengeType } from '../types/queryTypes';

export async function getChallenge(req: Request, res: Response, next: NextFunction) {
    try {
        const { id } = req.params;
        const challenge = await selectChallenge(id);
        res.status(200).json({ challenge });
    } catch (error) {
        next(error);
    }
}

export async function getUserChallenge(req: Request, res: Response, next: NextFunction) {
    try {
        const userId = res.locals.userId;
        const { id } = req.params;
        const userChallenge = await selectUserChallenge({
            userId,
            challengeId: id
        });
        res.status(200).json({ userChallenge });
    } catch (error) {
        next(error);
    }
}

export async function submitChallengeAnswer(req: Request, res: Response, next: NextFunction) {
    try {
        const { id } = req.params;
        const userId = res.locals.userId;
        const { challengeType, answer, characterId } = req.body as unknown as {
            challengeType: ChallengeType,
            answer: string,
            characterId: string
        };

        const userProgress = await selectUserChallenge({
            userId,
            challengeId: id
        });
        if (!userProgress) {
            await insertUserChallenge({
                userId,
                challengeId: id,
            });
        }
        let isCorrect = false;
        let feedback = "";
        switch (challengeType) {
            case "prophecy_rebuild": { 
                const result = await answerProphecyRebuild({
                    userId,
                    challengeId: id,
                    answer, 
                });
                isCorrect = result.isCorrect;
                feedback = result.feedback;
                break;
            }
            case "redacted_dossier":
                const result = await answerRedactedDossier({
                    userId,
                    challengeId: id,
                    answer,
                })
                isCorrect = result.isCorrect;
                feedback = result.feedback;
                break;
            case "system_breach": {
                const result = await answerSystemBreach({
                    userId,
                    challengeId: id,
                    answer,
                });
                isCorrect = result.isCorrect;
                feedback = result.feedback;
                break;
            }
            default: {
                console.error(`Unknown challenge type: ${challengeType}`);
                break;
            }
        }
        res.status(200).json({
            message: 'Challenge answer submitted successfully',
            isCorrect,
            feedback,
        });
    } catch (error) {
        next(error);
    }
}