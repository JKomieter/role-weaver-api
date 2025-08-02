import { Request, Response, NextFunction } from 'express';
import { insertUserChallenge, selectAllChallenges, selectAllUserChallenges, selectChallenge, selectUserChallenge, updateUserChallenge } from '../services/challengeServices';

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

export async function answerChallenge(req: Request, res: Response, next: NextFunction) {
    try {
        const { id } = req.params;
        const userId = res.locals.userId;
        const { isCorrect } = req.body;

        // Try to find existing user challenge
        let userChallenge = await selectUserChallenge({
            userId,
            challengeId: id
        });

        let userChallengeId: string;
        if (!userChallenge) {
            // Create if not found
            userChallengeId = await insertUserChallenge({
                userId,
                challengeId: id,
            });
        } else {
            userChallengeId = userChallenge.id;
        }

        await updateUserChallenge({
            userChallengeId,
            userId,
            challengeId: id,
            isCorrect
        });

        res.status(200).json({ message: 'Challenge answer submitted successfully' });
    } catch (error) {
        next(error);
    }
}

export async function getAllChallenges(req: Request, res: Response, next: NextFunction) {
    try {
        const challenges = await selectAllChallenges();
        res.status(200).json({ challenges });
    } catch (error) {
        next(error);
    }
}

export async function getUserChallenges(req: Request, res: Response, next: NextFunction) {
    try {
        const userId = res.locals.userId;
        const userChallenges = await selectAllUserChallenges({userId});
        res.status(200).json({ userChallenges });
    } catch (error) {
        next(error);
    }
}