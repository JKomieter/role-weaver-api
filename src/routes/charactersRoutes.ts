import { Router } from "express";
import { characterCaseHistories, characterChallenges, characterLores, getAllCaseHistories, getCharacter, getCharacters } from "../controllers/charactersController";
import { param } from "express-validator";
import protect from "../config/auth";

const charactersRouter = Router();

charactersRouter.get('/', getCharacters);

charactersRouter.use(protect);

charactersRouter.get(
    '/case-histories/all',
    getAllCaseHistories
);

charactersRouter.get(
    '/:id', 
    param('id').isUUID(), 
    getCharacter
);

charactersRouter.get(
    '/:characterId/case-histories',
    param('characterId').isUUID(),
    characterCaseHistories
);

charactersRouter.get(
    '/:characterId/lores',
    param('characterId').isUUID(),
    characterLores
);

charactersRouter.get(
    '/:characterId/challenges',
    param('characterId').isUUID(),
    characterChallenges
);



export default charactersRouter;