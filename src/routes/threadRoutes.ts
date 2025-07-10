import { Router } from "express";
import { getThread, send, threadChatStream } from "../controllers/threadController";
import { body, param, query } from "express-validator";
import protect from "../config/auth";

const threadRouter = Router();

threadRouter.get(
    "/chat/stream/:threadId",
    param('threadId'),
    query('page').optional().isInt({ min: 0 }),
    threadChatStream
)

threadRouter.use(protect);

threadRouter.post(
    "/chat/send/:threadId", 
    param('threadId'), 
    body('content'),
    body('modeId'),
    body('characterId'),
    send
);

threadRouter.get("/:id", param('id'), getThread);

export default threadRouter;