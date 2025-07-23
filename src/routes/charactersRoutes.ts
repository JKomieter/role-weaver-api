import { Router } from "express";
import { getCharacter, getCharacters } from "../controllers/charactersController";
import { param } from "express-validator";
import protect from "../config/auth";

const charactersRouter = Router();

charactersRouter.get('/', getCharacters);

charactersRouter.use(protect)

charactersRouter.get(
    '/:id', 
    param('id').isUUID(), 
    getCharacter
);

export default charactersRouter;