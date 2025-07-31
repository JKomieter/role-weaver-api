import { Request, Response, NextFunction } from 'express';
import { selectChallenge, selectUserChallenge, updateUserChallenge } from '../services/challengeServices';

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
        const {isCorrect} = req.body;
        await updateUserChallenge({
            userId,
            challengeId: id,
            isCorrect
        })
        res.status(200).json({ message: 'Challenge answer submitted successfully' });
    } catch (error) {
        next(error);
    }
}