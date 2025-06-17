import { Request, Response, NextFunction } from 'express';
import {isPremiumUser } from '../services/userServices';
import { getCharacterById, getCharacterDetailsById, getCharactersBasedOnSubscription } from '../services/charactersServices';

/**
 * This endpoint retrieves characters based on the user's subscription status.
 * It checks if the user has a premium subscription and returns the characters accordingly.
 * @param req 
 * @param res 
 * @param next 
 */
export async function getCharacters(req: Request, res: Response, next: NextFunction) {
    try {
        const userId = res.locals.userId;
        // Check if the user has a premium subscription
        const userHasPremium = await isPremiumUser(userId);

        // get the characters user has access to
        const characters = await getCharactersBasedOnSubscription(userHasPremium);
        
        // send the characters as response
        res.status(200).json({
            success: true,
            characters
        });
    } catch (error) {
        next(error);
    }
}

export async function getCharacter(req: Request, res: Response, next: NextFunction) {
    try {
        const characterId = req.params.characterId;
        const character = await getCharacterById(characterId);
        
        if (!character) {
            res.status(404).json({
                success: false,
                message: 'Character not found'
            });
            return;
        }
        res.status(200).json({
            success: true,
            character
        });
    } catch (error) {
        next(error);
    }
}

/**
 * This endpoint retrieves detailed information about a specific character.
 * It fetches both basic information and detailed information about the character by its ID.
 * @param req 
 * @param res 
 * @param next 
 */
export async function getCharacterDetails(req: Request, res: Response, next: NextFunction) {
    try {
        const characterId = req.params.characterId;
        const characterBasicInfo = await getCharacterById(characterId);
        const characterDetails = await getCharacterDetailsById(characterId);

        const character = {
            ...characterBasicInfo,
            ...characterDetails
        }

        res.status(200).json({  
            success: true,
            character
        });
    } catch (error) {
        next(error)        
    }
}