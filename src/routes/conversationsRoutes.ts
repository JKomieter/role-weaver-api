import { Router } from "express";
import auth from "../config/auth";
import { body, param, query } from "express-validator";
import { getConversationMessages, getConversations, chat } from "../controllers/conversationsController";

const conversationsRouter = Router();

// Middleware to protect all conversation routes
conversationsRouter.use(auth);

// GET /api/conversations
// Get a list of all conversations for the authenticated user
conversationsRouter.get(
    '/get-all',
    query('limit').optional().isInt({ min: 1 }).withMessage('Limit must be a positive integer'),
    query('page').optional().isInt({ min: 0 }).withMessage('Page must be a non-negative integer'),
    getConversations
);

// GET /api/conversations/:conversationId/messages
// Get messages for a specific conversation
conversationsRouter.get(
    '/get-messages/:conversationId',
    param('conversationId').isString().withMessage('Conversation ID must be a string'),
    query('characterId').optional().isString().withMessage('Character ID must be a string'), 
    query('limit').optional().isInt({ min: 1 }).withMessage('Limit must be a positive integer'),
    query('page').optional().isInt({ min: 0 }).withMessage('Page must be a non-negative integer'),
    getConversationMessages
);

// POST /api/conversations/:conversationId/messages
// Send a subsequent message to an EXISTING conversation
conversationsRouter.post(
    '/chat/:conversationId', // Changed: Explicitly posting to the messages sub-collection
    param('conversationId').isString().withMessage('Conversation ID must be a string'),
    body('characterId').optional().isString().withMessage('Character ID must be a string'), // Optional, useful for validation/filtering
    body('message').isString().withMessage('Message is required'),
    chat // Consider renaming this controller to something like `postMessageToConversation`
);

export default conversationsRouter;