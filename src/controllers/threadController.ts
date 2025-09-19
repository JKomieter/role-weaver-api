import { NextFunction, Request, Response } from "express";
import {
    canSend, hardDeleteThreadMemories, insertMessages, insertThread,
    resetThreadMemory, selectThread, selectThreadMessages, selectThreads,
    softClearConversation, softDeleteMessage, softDeleteMessages, softDeleteThreads,
    streamToOpenAI, updateThreadMode
} from "../services/threadServices";
import { MessageStatus, Role } from "../types/queryTypes";
import clients from "../utils/clientsStore";
import { isUserPro } from "../services/userServices";
import { isModePro } from "../services/charactersServices";
import supabase from "../db/client";
import logger from "../config/logger";
import sanitizeHtml from 'sanitize-html';

const MAX_CLIENTS = 500;

export async function getThread(req: Request, res: Response, next: NextFunction) {
    try {
        const { id } = req.params;
        const userId = res.locals.userId;
        const page = parseInt(req.query.page as string) || 0;
        const thread = await selectThread({
            threadId: id,
            userId
        });
        const messages = await selectThreadMessages({ thread, page });
        res.status(200).json({
            thread,
            messages
        });
    } catch (error) {
        if (!res.headersSent) next(error);;
    }
}

export async function threadChatStream(req: Request, res: Response) {
    const { threadId } = req.params;

    // Enforce max connection limit
    let totalConnections = 0;
    for (const set of clients.values()) {
        totalConnections += set.size;
    }
    if (totalConnections >= MAX_CLIENTS) {
        logger.warn(`Max SSE clients reached (${MAX_CLIENTS}). Rejecting new connection.`);
        res.status(503).json({ error: 'Server busy. Try again later.' });
        return;
    }
    try {
        if (res.headersSent) return;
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
        logger.info(`SSE clients for thread ${threadId}: ${set.size} (total threads: ${clients.size})`);

        // ping every 15 s so proxies keep it open
        const ping = setInterval(() => {
            console.log(`pinging ${threadId}`);
            res.write('event: ping\ndata: ping\n\n');
        }, 15_000);

        req.on('close', () => {
            try {
                clearInterval(ping);
                set.delete(res);
            } finally {
                if (set.size === 0) {
                    clients.delete(threadId);
                }
            }
        });
        return;
    } catch (error) {
        logger.error('Error in threadChatStream:', error);
        try {
            res.end();
        } catch {
            // Ignore errors during res.end()
        } finally {
            // Ensure the response is removed from the set and the set is deleted if empty
            const set = clients.get(threadId);
            if (set) {
                set.delete(res);
                if (set.size === 0) {
                    clients.delete(threadId);
                }
            }
        }

        // Periodically log the size of the clients map for monitoring
        if (clients.size % 10 === 0) {
            logger.info(`Clients map size: ${clients.size}`);
        }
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
            res.status(403).json({
                error: 'Daily quota exceeded'
            });
            return;
        }

        // create a thread if it doesn't exist
        await insertThread({
            threadId,
            characterId,
            userId,
            modeId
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
        const sanitizedContent = sanitizeHtml(message.content, {
            allowedTags: [],
            allowedAttributes: {},
        });

        await streamToOpenAI({
            content: sanitizedContent,
            threadId,
            userMessageId,
            assistantMessageId,
            userId,
            characterId,
            modeId
        })
        return;
    } catch (error) {
        if (!res.headersSent) if (!res.headersSent) next(error);;
    }
}

export async function changeMode(req: Request, res: Response, next: NextFunction) {
    try {
        const { threadId } = req.params;
        const { modeId, modeName, characterId } = req.body;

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
            content: `Mode changed to ${modeName}`,
            role: 'system' as Role,
            threadId,
            userId: res.locals.userId,
            characterId,
            status: 'completed' as MessageStatus
        }

        await insertMessages([systemMessage]);

        await updateThreadMode({
            threadId,
            modeId,
        })

        res.status(200).json({
            message: 'Mode updated successfully',
        });
    } catch (error) {
        if (!res.headersSent) next(error);;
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
        res.status(204).send();
        return;
    } catch (error) {
        if (!res.headersSent) next(error);;
    }
}

export async function reportIssue(req: Request, res: Response, next: NextFunction) {
    try {
        const { threadId } = req.params;
        const { category, deviceInfo, comment, messageId } = req.body;
        const userId = res.locals.userId;

        await supabase.from("reports")
            .insert({
                fk_thread_id: threadId || null,
                fk_user_id: userId,
                category,
                device_info: deviceInfo,
                comment,
                fk_message_id: messageId
            })

        res.status(200).json({
            message: 'Issue reported successfully',
            threadId
        });
        return;
    } catch (error) {
        if (!res.headersSent) next(error);;
    }
}

export async function clearConversation(req: Request, res: Response, next: NextFunction) {
    try {
        const { threadId } = req.params;
        const userId = res.locals.userId;

        // Clear the conversation by soft deleting all messages in the thread
        await softClearConversation({
            threadId,
            userId
        });

        // reset thread summary
        await resetThreadMemory({ threadId })
        res.status(200).json({
            message: 'Conversation cleared successfully',
            threadId
        });

    } catch (error) {
        if (!res.headersSent) next(error);;
    }
}

export async function deleteThreads(req: Request, res: Response, next: NextFunction) {
    try {
        const { threadIds } = req.body;
        const userId = res.locals.userId;

        // Soft delete the thread
        await softDeleteThreads({
            threadIds,
            userId
        });

        res.status(200).json({
            message: 'Threads deleted successfully',
        });
    } catch (error) {
        if (!res.headersSent) next(error);;
    }
}

export async function getThreads(req: Request, res: Response, next: NextFunction) {
    try {
        const userId = res.locals.userId;
        const page = parseInt(req.query.page as string) || 0;
        const characterId = (req.query.characterId as string) || undefined;
        const searchText = (req.query.searchText as string) || undefined;

        const threads = await selectThreads({
            userId,
            page,
            characterId,
            searchText
        });

        res.status(200).json(threads);
    } catch (error) {
        if (!res.headersSent) next(error);;
    }
}

export async function pinThreads(req: Request, res: Response, next: NextFunction) {
    try {
        const userId = res.locals.userId;
        const { threadIds } = req.body;

        // Validate threadIds
        if (!Array.isArray(threadIds) || threadIds.length === 0) {
            return res.status(400).json({ error: 'Invalid thread IDs' });
        }

        // Pin threads in the database
        await supabase.from('threads').update({ is_pinned: true }).in('id', threadIds).eq('fk_user_id', userId);

        res.status(200).json({ message: 'Threads pinned successfully' });
    } catch (error) {
        if (!res.headersSent) next(error);;
    }
}

export async function clearChatHistory(req: Request, res: Response, next: NextFunction) {
    try {
        const userId = res.locals.userId;

        // soft delete all user's threads
        const { data, error } = await supabase.from('threads').update({
            deleted_at: new Date().toISOString()
        }).eq('fk_user_id', userId)
            .select('id');

        if (error && error.code !== 'PGRST116') {
            logger.error(`Error clearing chat history for user ${userId}: ${error.message}`);
            return res.status(500).json({ error: 'Failed to clear chat history' });
        }

        // hard delete thread memories
        if (data && data.length > 0) {
            const threadIds = data.map(thread => thread.id);
            await hardDeleteThreadMemories(threadIds);
            await softDeleteMessages({
                threadIds,
                userId
            })
        }

        res.status(200).json({ message: 'Chat history cleared successfully' });
    } catch (error) {
        if (!res.headersSent) next(error);;
    }
}

export async function requestExportAllChats(req: Request, res: Response, next: NextFunction) {
    try {
        const userId = res.locals.userId;
        const { data, error } = await supabase
            .from('chat_exports')
            .insert({
                fk_user_id: userId,
            })
            .select('id')
            .single();

        if (error) {
            throw new Error(`Error requesting chat export: ${error.message}`);
        }
        console.log(`Chat export requested for user ${userId}, export ID: ${data.id}`);
        res.status(200).json({ exportId: data.id });
    } catch (error) {
        if (!res.headersSent) next(error);;
    }
}