import { NextFunction, Request, Response } from "express";
import { getUserConversations, getUserConversationMessages, createConversation, respondToMessage } from "../services/conversationsServices";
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
        const page = parseInt(req.query.page as string) || 0; // Default offset to 0

        const conversations = await getUserConversations(userId, limit, page);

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
        const conversationId = req.params.conversationId;
        const characterId = req.query.characterId as string;
        const limit = parseInt(req.query.limit as string) || 10; // Default limit to 10
        const page = parseInt(req.query.page as string) || 0; // Default page to 0
        
        const messages = await getUserConversationMessages(
            conversationId,
            userId,
            characterId,
            limit,
            page
        );

        res.status(200).json({
            success: true,
            messages
        });
    } catch (error) {
        next(error);
    }
}

export async function chat(req: Request, res: Response, next: NextFunction) {
    try {
        const conversationId = req.params.conversationId;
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
        await createConversation(conversationId, userId, characterId);
        // Get the responsible character and respond to the initial message
        const modelMessage = await respondToMessage(
            characterId,
            conversationId,
            message,
            userId
        );

        res.status(200).json({
            success: true,
            conversationId,
            modelMessage,
            characterId,
        });
    } catch (error) {
        next(error);
    }
}
