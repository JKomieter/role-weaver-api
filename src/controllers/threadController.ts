import { NextFunction, Request, Response } from "express";
import { canSend, insertMessages, insertThread, selectThread, selectThreadMessages, softDeleteMessage, streamToOpenAI } from "../services/threadServices";
import { MessageStatus, Role } from "../types/queryTypes";
import clients from "../utils/clientsStore";
import { isUserPro } from "../services/userServices";
import { isModePro } from "../services/charactersServices";


export async function getThread(req: Request, res: Response, next: NextFunction) {
    try {
        const { id } = req.params;
        const page = parseInt(req.query.page as string) || 0;
        const thread = await selectThread(id);
        const messages = await selectThreadMessages(thread, page);
        res.status(200).json({
            thread,
            messages
        });
    } catch (error) {
        next(error);
    }
}

export async function threadChatStream(req: Request, res: Response, next: NextFunction) {
    try {
        const { threadId } = req.params;
        // SSE headers
        res.set({
            'Content-Type': 'text/event-stream',
            'Cache-Control': 'no-cache',
            Connection: 'keep-alive',
        });
        res.flushHeaders();

        // Add the response to the clients map
        const set = clients.get(threadId) || new Set<Response>();
        set.add(res);
        clients.set(threadId, set);

        // ping every 15 s so proxies keep it open
        const ping = setInterval(() => {
            console.log(`pinging ${threadId}`);
            res.write('event: ping\ndata: ping\n\n');
        }, 15_000);

        req.on('close', () => {
            clearInterval(ping);
            set.delete(res);
            if (set.size === 0) {
                clients.delete(threadId);
            }
        });
    } catch (error) {
        next(error);
    }
}

export async function send(req: Request, res: Response, next: NextFunction) {
    try {
        const userId = res.locals.userId;
        const { threadId } = req.params;
        const { message, modeId, characterId } = req.body;
        
        // check if user has sending rights
        const canUserSend = await canSend(userId)
        if (!canUserSend) {
            return res.status(403).json({
                error: 'Daily quota exceeded'
            });
        }

        // create a thread if it doesn't exist
        await insertThread({
            threadId,
            characterId,
            userId
        });
        // add user message to a thread messages
        const userMessage = {
            id: message.id,
            content: message.content,
            role: 'user' as Role,
            threadId,
            userId,
            characterId,
            status: 'pending' as MessageStatus 
        };

        const assistantMessage = {
            content: '',
            role: 'assistant' as Role,
            threadId,
            userId,
            characterId,
            status: 'pending' as MessageStatus,
        };
        const [userMessageId, assistantMessageId] = await insertMessages([userMessage, assistantMessage]);

        res.status(200).json({
            message: 'Message sent successfully',
            threadId,
        });

        await streamToOpenAI({
            content: message.content,
            threadId,
            userMessageId,
            assistantMessageId,
            userId,
            characterId,
            modeId
        })
    } catch (error) {
        next(error);
    }
}

export async function changeMode(req: Request, res: Response, next: NextFunction) {
    try {
        const { threadId } = req.params;
        const { modeId, characterId } = req.body;

        // if mode is pro and user is not pro, return error
        const isPro = await isUserPro(res.locals.userId);
        const modePro = await isModePro(modeId);
        if (modePro && !isPro) {
            res.status(402).json({
                error: 'Mode is pro and user is not pro'
            });
            return;
        }

        // insert a system message to change the mode
        const systemMessage = {
            content: `Mode changed to ${modeId}`,
            role: 'system' as Role,
            threadId,
            userId: res.locals.userId,
            characterId, 
            status: 'completed' as MessageStatus
        }

        await insertMessages([systemMessage]);

        res.status(200).json({
            message: 'Mode updated successfully',
            threadId,
            modeId
        });
    } catch (error) {
        next(error);
    }
}

export async function deleteMessage(req: Request, res: Response, next: NextFunction) {
    try {
        const { messageId } = req.params;
        const { threadId } = req.body;
        
        await softDeleteMessage({
            messageId,
            threadId,
        });
        res.status(200).json({
            message: 'Message deleted successfully',
            threadId,
            messageId
        });
    } catch (error) {
        next(error);
    }
}