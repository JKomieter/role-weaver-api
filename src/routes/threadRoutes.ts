import { Router } from "express";
import { changeMode, clearChatHistory, clearConversation, deleteMessage, deleteThreads, getThread, getThreads, pinThreads, reportIssue, requestExportAllChats, send, threadChatStream } from "../controllers/threadController";
import { body, param, query } from "express-validator";
import protect from "../config/auth";

const threadRouter = Router();

threadRouter.get(
    "/chat/stream/:threadId",
    param('threadId').isUUID(),
    query('page').optional().isInt({ min: 0 }),
    threadChatStream
)

threadRouter.use(protect);

threadRouter.get(
    '/',
    query('page').optional().isInt({ min: 0 }),
    getThreads
);

threadRouter.post(
    "/chat/send/:threadId", 
    param('threadId').isUUID(), 
    body('content').isString().notEmpty(),
    body('modeId').isUUID(),
    body('characterId').isUUID(),
    send
);

threadRouter.get(
    "/:id", 
    param('id').isUUID(), 
    getThread
);

threadRouter.delete(
    '/chat/messages/:messageId',
    param('messageId').isUUID(),
    body('threadId').isUUID(),
    deleteMessage
)

threadRouter.post(
    '/chat/change-mode/:threadId',
    body('modeId').isUUID(),
    body('characterId').isUUID(),
    body('modeName').optional().isString(),
    param('threadId').isUUID(),
    changeMode
)

threadRouter.post(
    '/chat/report/:threadId',
    param('threadId').optional().isUUID(),
    body('category'),
    reportIssue
);

threadRouter.delete(
    '/chat/clear/:threadId',
    param('threadId').isUUID(),
    clearConversation
)

threadRouter.delete(
    '/',
    body('threadIds').isArray().notEmpty(),
    deleteThreads
)

threadRouter.patch(
    '/pin',
    body('threadIds').isArray().notEmpty(),
    pinThreads
)

threadRouter.delete(
    '/clear/history',
    clearChatHistory
)

threadRouter.post(
    '/export/all',
    requestExportAllChats
)

export default threadRouter;