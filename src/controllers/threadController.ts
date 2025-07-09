import { NextFunction, Request, Response } from "express";
import { insertMessage, insertThread, selectThread, selectThreadMessages, streamToOpenAI } from "../services/threadServices";

const clients = new Map<string, Set<Response>>()

export async function getThread(req: Request, res: Response, next: NextFunction) {
    try {
        const { id } = req.params;
        const thread = await selectThread(id);
        const messages = await selectThreadMessages(thread);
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
        const ping = setInterval(() => res.write(':\n\n'), 15_000);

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
        const userMessageId = await insertMessage({
            content,
            role: 'user',
            threadId,
            userId,
            characterId,
            status: 'pending'
        });

        const assistantMessageId = await insertMessage({
            content: '',
            role: 'assistant',
            threadId,
            userId,
            characterId,
            status: 'pending'
        });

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