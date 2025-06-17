import { Router } from "express";
import auth from "../config/auth";
import { getCharacter, getCharacterDetails, getCharacters } from "../controllers/charactersController";
import { param } from "express-validator";

const charactersRouter = Router();

// Middleware to protect routes
charactersRouter.use(auth);

// Define character-related routes here
charactersRouter.get('/', getCharacters);

charactersRouter.get(
    '/:characterId', 
    param('characterId').isString().withMessage('Character ID must be a string'),
    getCharacter
); 

charactersRouter.get(
    '/details/:characterId',
    param('characterId').isString().withMessage('Character ID must be a string'),
    getCharacterDetails
);

export default charactersRouter;