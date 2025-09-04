import { Request, Response, NextFunction } from 'express';
import { insertChallengeAttempt, selectAllChallengeAttempts, selectAllChallenges, selectChallenge, selectChallengeAttempt, updateRapport } from '../services/challengeServices';

export async function getChallenge(req: Request, res: Response, next: NextFunction) {
    try {
        const { id } = req.params;
        const challenge = await selectChallenge(id);
        if (!challenge) {
            res.status(404).json({ error: "Challenge not found" });
            return;
        }
        res.status(200).json({ challenge });
    } catch (error) {
        if (!res.headersSent) if (!res.headersSent) next(error);;
    }
}

export async function getChallengeAttempt(req: Request, res: Response, next: NextFunction) {
    try {
        const userId = res.locals.userId;
        const { id } = req.params;
        const challengeAttempt = await selectChallengeAttempt({
            userId,
            challengeId: id
        });
        res.status(200).json({ challengeAttempt });
    } catch (error) {
        if (!res.headersSent) next(error);;
    }
}

export async function answerChallenge(req: Request, res: Response, next: NextFunction) {
    try {
        const { id } = req.params;
        const userId = res.locals.userId;
        const { isCorrect, characterId } = req.body;
        
        await insertChallengeAttempt({
            userId,
            challengeId: id,
            isCorrect
        });

        res.status(200).json({ message: 'Challenge answer submitted successfully' });

        await updateRapport({
            userId,
            characterId,
            isCorrect
        })
    } catch (error) {
        if (!res.headersSent) next(error);;
    }
}

export async function getAllChallenges(req: Request, res: Response, next: NextFunction) {
    try {
        const challenges = await selectAllChallenges();
        res.status(200).json({ challenges });
    } catch (error) {
        if (!res.headersSent) next(error);;
    }
}

export async function getChallengeAttempts(req: Request, res: Response, next: NextFunction) {
    try {
        const userId = res.locals.userId;
        const challengeAttempts = await selectAllChallengeAttempts({ userId });
        res.status(200).json({ challengeAttempts });
    } catch (error) {
        if (!res.headersSent) next(error);;
    }
}