import { NextFunction, Request, Response } from "express";
import { getUserConversations, getUserConversationMessages, buildFullCharacterContext, getChatHistory, buildPrompt, askModal, saveMessages, generateAndSaveConversationTitle, createConversation, respondToMessage } from "../services/conversationsServices";
import { Message } from "../types/queryTypes";
import { getCharacterById } from "../services/charactersServices";
import { getUserCurrentFreeTurns } from "../services/userServices";

/**
 * This endpoint retrieves conversations for a user.
 * It fetches the conversations based on the user's ID, with optional pagination parameters.
 * @param req 
 * @param res 
 * @param next 
 */
export async function getConversations(req: Request, res: Response, next: NextFunction) {
    try {
        const userId = res.locals.userId;
        const limit = parseInt(req.query.limit as string) || 10; // Default limit to 10
        const offset = parseInt(req.query.offset as string) || 0; // Default offset to 0

        const conversations = await getUserConversations(userId, limit, offset);

        res.status(200).json({
            success: true,
            conversations
        });
    } catch (error) {
        next(error);
    }
}

/**
 * This endpoint retrieves messages for a specific conversation.
 * If the conversation does not exist, it creates a new one.
 * It fetches messages based on the conversation ID, user ID, and character ID, with optional pagination parameters.
 * @param req 
 * @param res 
 * @param next 
 * @response - Returns the conversation ID and an array of messages, character details.
 */
export async function getConversationMessages(req: Request, res: Response, next: NextFunction) {
    try {
        const userId = res.locals.userId;
        let conversationId = req.params.id;
        const characterId = req.query.characterId as string;
        const limit = parseInt(req.query.limit as string) || 10; // Default limit to 10
        const offset = parseInt(req.query.offset as string) || 0; // Default offset to 0

        let messages: Message[] = [];
        if (conversationId === "undefined" || !conversationId) {
            messages = await getUserConversationMessages(
                conversationId,
                userId,
                characterId,
                limit,
                offset
            );
        }

        const character = await getCharacterById(characterId);

        res.status(200).json({
            success: true,
            messages
        });
    } catch (error) {
        next(error);
    }
}

export default async function initiateNewConversation(req: Request, res: Response, next: NextFunction) {
    try {
        const { characterId, message } = req.body;
        const userId = res.locals.userId;

        // check user's current free turns
        const userCurrentFreeTurns = await getUserCurrentFreeTurns(userId);
        if (userCurrentFreeTurns <= 0) {
            res.status(403).json({
                success: false,
                message: "You have used all your free turns for today."
            });
            return;
        }

        // create a new conversation
        const conversationId = await createConversation(userId, characterId);

        // Get the responsible character and respond to the initial message
        const responseText = await respondToMessage(
            characterId,
            conversationId,
            message,
            userId
        );

        res.status(200).json({
            success: true,
            conversationId,
            responseText,
            characterId,
        });
    } catch (error) {

    }
}

/**
 *  This endpoint resumes a conversation by processing a new message.
 *  It checks the user's current free turns, retrieves the character and context, builds a prompt,
 *  calls the AI model, saves the message and response, and generates a conversation title.
 * @param req 
 * @param res 
 * @param next 
 * @returns - This endpoint resumes a conversation by processing a new message.
 */
export async function resumeConversation(req: Request, res: Response, next: NextFunction) {
    try {
        const conversationId = req.params.conversationId;
        const userId = res.locals.userId;
        const { message, characterId } = req.body;

        // check user's current free turns
        const userCurrentFreeTurns = await getUserCurrentFreeTurns(userId);
        if (userCurrentFreeTurns <= 0) {
            res.status(403).json({
                success: false,
                message: "You have used all your free turns for today."
            });
            return;
        }

        // Get the responsible character and build the full context
        const responseText = await respondToMessage(
            characterId,
            conversationId,
            message,
            userId
        );

        res.status(200).json({
            success: true,
            conversationId,
            responseText,
            characterId,
        });

    } catch (error) {
        next(error)
    }
}
