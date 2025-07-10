import { NextFunction, Request, Response } from "express";
import { insertMessage, insertThread, selectThread, selectThreadMessages, streamToOpenAI } from "../services/threadServices";
import { MessageStatus, Role } from "../types/queryTypes";
import clients from "../utils/clientsStore";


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
        const { content, modeId, characterId } = req.body;

        // create a thread if it doesn't exist
        await insertThread({
            threadId,
            characterId,
            userId
        });
        // add user message to a thread messages
        const userMessage = {
            content,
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
        const [userMessageId, assistantMessageId] = await insertMessage([userMessage, assistantMessage]);

        res.status(200).json({
            message: 'Message sent successfully',
            threadId,
        });

        await streamToOpenAI({
            content,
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
        const { modeId } = req.body;

        // insert a system message to change the mode
        const systemMessage = {
            content: `Mode changed to ${modeId}`,
            role: 'system' as Role,
            threadId,
            userId: res.locals.userId,
            characterId: null, // Assuming no character for system messages
            status: 'pending' as MessageStatus
        }

        res.status(200).json({
            message: 'Mode updated successfully',
            threadId,
            modeId
        });
    } catch (error) {
        next(error);
    }
}