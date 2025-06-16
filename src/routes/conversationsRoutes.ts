import { Router } from "express";
import auth from "../config/auth";
import { body, param, query } from "express-validator";
import initiateNewConversation, { getConversationMessages, getConversations, resumeConversation } from "../controllers/conversationsController";

const conversationsRouter = Router();

// Middleware to protect routes
conversationsRouter.use(auth);

conversationsRouter.get(
    '/', 
    query('limit').optional().isInt({ min: 1 }).withMessage('Limit must be a positive integer'),
    query('offset').optional().isInt({ min: 0 }).withMessage('Offset must be a non-negative integer'),
    getConversations
);

conversationsRouter.get(
    '/:conversationId/messages',
    param('conversationId').isString().withMessage('Conversation ID must be a string'),
    query('characterId').optional().isString().withMessage('Character ID must be a string'),
    query('limit').optional().isInt({ min: 1 }).withMessage('Limit must be a positive integer'),
    query('offset').optional().isInt({ min: 0 }).withMessage('Offset must be a non-negative integer'),
    getConversationMessages 
)

conversationsRouter.post(
    '/new',
    body('characterId').isString().withMessage('Character ID is required'),
    body('message').isString().withMessage('Message is required'),
    initiateNewConversation
)

conversationsRouter.post(
    '/:conversationId',
    param('conversationId').isString().withMessage('Conversation ID must be a string'),
    body('message').isString().withMessage('Message is required'),
    body('characterId').isString().withMessage('Character ID is required'),
    resumeConversation
)

export default conversationsRouter;