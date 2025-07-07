import { Router } from "express";
import { getCharacter, getCharacters } from "../controllers/charactersController";
import { param } from "express-validator";

const charactersRouter = Router();

charactersRouter.get('/', getCharacters);

charactersRouter.get('/:id', param('id'), getCharacter);


export default charactersRouter;