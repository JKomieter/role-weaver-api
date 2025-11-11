import { ChatCompletionMessageParam } from "openai/resources/chat/completions";
import logger from "../config/logger";
import { openai } from "../config/openai";
import { initializePinecone } from "../config/pinecone";
import supabase from "../db/client";
import { OpenAIError, PineconeError, QueryError } from "../middleware/errorHandler";
import { Category, Message, MessageStatus, Role, Thread, GlobalUserCharacterState } from '../types/queryTypes';
import clients from "../utils/clientsStore";
import envConfig from "../config/envConfig";
import { v4 as uuidv4 } from 'uuid';
import { summarizeThread } from "../helpers/summarizers";
import { generateConversationTitle } from "../helpers/threadTitle";
import { redis } from "../config/redis";
import * as Sentry from "@sentry/node"

const CAT_WEIGHT: Record<Category, number> = {
    persona_detail: 1.00,
    style: 0.80,
    relationship: 0.70,
    case_history: 0.60,
    lore: 0.50,
    environment: 0.40,
    appearance: 0.20,
};

export async function selectThreadMessages({
    thread,
    page,
    batch = 30, // default batch size
    all
}: {
    thread: Thread | null,
    page: number,
    batch?: number,
    all?: boolean
}): Promise<Message[]> {
    if (!thread) {
        logger.info("Thread is null, returning empty message list");
        return [];
    }
    try {
        let query = supabase
            .from('messages')
            .select('*')
            .eq('fk_thread_id', thread.id)
            .in('status', ['pending', 'completed', 'error'])
            .is('deleted_at', null)
            .order('created_at', { ascending: false });

        if (!all) {
            query = query.range(page * batch, (page + 1) * batch - 1); // paginate if not all
        }

        const { data, error } = await query;
        if (error && error.code !== 'PGRST116') {
            throw new QueryError('Thread messages cannot be found', error);
        }
        logger.info(`Fetched ${data?.length || 0} messages for thread ID: ${thread.id}`);
        return (data || [])
    } catch (error) {
        throw error
    }
}

export async function selectThread({
    threadId,
    userId
}: {
    threadId: string,
    userId: string
}): Promise<Thread | null> {
    try {
        const { data, error } = await supabase
            .from('threads')
            .select('*')
            .eq('id', threadId)
            .eq('fk_user_id', userId)
            .is('deleted_at', null)
            .single();
        if (error && error.code !== 'PGRST116') {
            throw new QueryError('Thread cannot be found', error);
        }
        logger.info(`Fetched thread with ID: ${threadId}`);
        return data;
    } catch (error) {
        throw error
    }
}

export async function softDeleteMessage({
    messageId,
    threadId
}: {
    messageId: string,
    threadId: string
}) {
    try {
        const { error } = await supabase
            .from('messages')
            .update({ deleted_at: new Date().toISOString() })
            .eq('id', messageId)
            .eq('fk_thread_id', threadId);

        if (error) {
            throw new QueryError('Error soft deleting message', error);
        }
        logger.info(`Soft deleted message with ID: ${messageId} from thread ID: ${threadId}`);
    } catch (error) {
        throw error
    }
}

export async function insertThread({
    threadId,
    characterId,
    userId,
    modeId
}: {
    threadId: string,
    characterId: string,
    userId: string,
    modeId: string
}) {
    try {
        // check if the thread already exists
        const existingThread = await selectThread({
            threadId,
            userId
        });
        if (existingThread) {
            logger.info(`Thread with ID ${threadId} already exists, skipping insert`);
            return;
        }

        const { error } = await supabase
            .from('threads')
            .insert({
                id: threadId,
                fk_character_id: characterId,
                fk_user_id: userId,
                fk_mode_id: modeId,
            })
            .select('id')
            .single();

        if (error) {
            throw new QueryError('Error inserting thread', error);
        }

        logger.info(`Inserted new thread with ID`);
    } catch (error) {
        throw error
    }
}

export async function updateThreadMode({
    threadId,
    modeId,
}: {
    threadId: string,
    modeId: string,
}) {
    try {
        const { error } = await supabase
            .from('threads')
            .update({
                fk_mode_id: modeId,
            })
            .eq('id', threadId);

        if (error) {
            throw new QueryError('Error updating thread mode', error);
        }

        logger.info(`Updated thread mode for thread ID: ${threadId} to mode ID: ${modeId}`);
    } catch (error) {
        throw error
    }
}

export async function insertMessages(
    messages: {
        id?: string,
        content: string,
        role: Role,
        threadId: string,
        userId: string | null,
        characterId: string | null,
        status?: MessageStatus
    }[]
) {
    try {
        const now = Date.now();
        const interval = 1000; // 1 second between messages

        const prepared = messages.map((msg, i) => ({
            id: msg.id || uuidv4(),
            content: msg.content,
            role: msg.role,
            fk_thread_id: msg.threadId,
            fk_user_id: msg.userId,
            fk_character_id: msg.characterId,
            status: msg.status || 'pending',
            created_at: new Date(now - (messages.length - 1 - i) * interval).toISOString()
        }));
        const { data, error } = await supabase.from('messages').insert(prepared).select('id');
        if (error) throw new QueryError('Error inserting messages', error);
        logger.info(`Inserted ${data?.length || 0} messages into the database`);
        return data?.map(d => d.id) || [];

    } catch (error) {
        throw error
    }
}

export async function deleteMessages(ids: string[]) {
    try {
        const { error } = await supabase
            .from('messages')
            .delete()
            .in('id', ids);
        if (error) {
            console.error(JSON.stringify(error));
            throw new QueryError('Error deleting messages', error);
        }
        logger.info(`Deleted ${ids.length} messages from the database`);
    } catch (error) {
        throw error
    }
}

// function finalScore(fields: Record<string, any>): number {
//     const now = Date.now();
//     const sim = fields.score;                       // cosine 0-1
//     const catW = CAT_WEIGHT[fields.type as Category];
//     const recW = fields.released_at          // optional freshness boost
//         ? Math.exp(
//             -(now - Date.parse(fields.released_at)) /
//             (1000 * 60 * 60 * 24 * 90)           // 90-day half-life
//         )
//         : 1;
//     return sim * catW * recW;
// }

export async function getPinconeContext({
    characterId,
    content
}: {
    characterId: string,
    content: string
}) {
    try {
        const { pineconeIndex } = await initializePinecone();
        const namespace = pineconeIndex.namespace(characterId);

        // Reduce topK for faster response if you don't need 5
        const response = await namespace.searchRecords({
            query: {
                inputs: { text: content },
                topK: 3,
            },
        });

        const prompt = response.result.hits
            .map(hit => {
                const fields = hit.fields as { text?: string; type?: string };
                if (!fields.text) return '';
                return `## ${fields.type || 'Context'}:\n${fields.text.trim()}`;
            })
            .filter(Boolean)
            .join('\n\n');

        return prompt;
    } catch (error) {
        Sentry.captureException(error);
        throw new PineconeError(`Error fetching Pinecone context for character ${characterId}`, error);
    }
}

async function getPersonaPromptAndModePromptModifier({
    modeId,
    characterId
}: {
    modeId: string,
    characterId: string
}): Promise<{
    personaPrompt: string,
    modePromptModifier: string
}> {
    try {
        // check cache first
        const cacheKey = `persona_mode:${characterId}:${modeId}`;
        const cached = await redis.get(cacheKey);
        if (cached) {
            return cached as { personaPrompt: string, modePromptModifier: string };
        }

        const [personaResult, modeResult] = await Promise.all([
            supabase
                .from('characters')
                .select('persona_prompt')
                .eq('id', characterId)
                .single(),
            supabase
                .from('modes')
                .select('prompt_modifier')
                .eq('id', modeId)
                .eq('fk_character_id', characterId)
                .single()
        ]);

        if (personaResult.error && personaResult.error.code !== 'PGRST116') {
            throw new QueryError('Error fetching persona prompt', personaResult.error);
        }
        if (modeResult.error && modeResult.error.code !== 'PGRST116') {
            throw new QueryError('Error fetching mode prompt modifier', modeResult.error);
        }

        // cache the result 
        await redis.set(cacheKey, {
            personaPrompt: personaResult.data?.persona_prompt || '',
            modePromptModifier: modeResult.data?.prompt_modifier || ''
        }, { ex: 3600 }); // cache for 1 hour

        return {
            personaPrompt: personaResult.data?.persona_prompt || '',
            modePromptModifier: modeResult.data?.prompt_modifier || ''
        };
    } catch (error) {
        Sentry.captureException(error);
        throw error
    }
}

async function getMemoryContext({
    threadId,
}: { threadId: string }): Promise<{
    messages: Array<{ role: Role, content: string }>,
    summary: string
}> {
    try {
        // Fetch messages and summary in parallel
        const [messagesResult, memoryResult] = await Promise.all([
            supabase
                .from('messages')
                .select('role, content')
                .eq('fk_thread_id', threadId)
                .is('deleted_at', null)
                .order('created_at', { ascending: false })
                .limit(8),
            supabase
                .from('thread_memories')
                .select('summary')
                .eq('fk_thread_id', threadId)
                .single()
        ]);

        const messagesError = messagesResult.error;
        const messages = messagesResult.data;
        const memoryError = memoryResult.error;
        const memory = memoryResult.data;

        if (messagesError && messagesError.code !== 'PGRST116') {
            throw new QueryError('Error fetching thread messages', messagesError);
        }
        if (memoryError && memoryError.code !== 'PGRST116') {
            throw new QueryError('Error fetching thread memory', memoryError);
        }

        let pastMessages: Array<{ role: Role, content: string }> = [];
        if (messages && messages.length > 0) {
            const systemIndex = messages.findIndex(msg => msg.role === 'system');
            if (systemIndex !== -1) {
                pastMessages = messages.slice(0, systemIndex).reverse();
            } else {
                pastMessages = messages.slice(0, -1).reverse();
            }
        }

        const summary = memory && memory.summary
            ? `## Memory Summary:\n${memory.summary}`
            : '## Memory Summary:\nNo summary available.';

        return {
            messages: pastMessages,
            summary
        };
    } catch (error) {
        logger.error('Error getting memory context:', error);
        Sentry.captureException(error);
        return { messages: [], summary: '' };
    }
}

async function globalUserCharacterStatePrompt({ userId, characterId }: { userId: string, characterId: string }) {
    try {
        // Fetch global user-character state
        const { data: globalState, error: globalStateError } = await supabase
            .from('global_user_character_states')
            .select('key_facts, rapport_score')
            .eq('fk_user_id', userId)
            .eq('fk_character_id', characterId)
            .single();

        if (globalStateError && globalStateError.code !== 'PGRST116') {
            throw new QueryError('Error fetching global user-character state', globalStateError);
        }

        const state = globalState as GlobalUserCharacterState;

        // Fetch rapport rule based on rapport score
        const { data: rapportRule, error: rapportRuleError } = await supabase
            .from('rapport_rules')
            .select('prompt')
            .eq('fk_character_id', characterId)
            .eq('score', state?.rapport_score || 0)
            .single();

        if (rapportRuleError && rapportRuleError.code !== 'PGRST116') {
            throw new QueryError('Error fetching rapport rule', rapportRuleError);
        }

        return {
            globalState: `## Global User-Character State:\n- Key Facts: ${state?.key_facts || 'None'}`,
            rapportRule: rapportRule?.prompt || 'No rapport rule available',
        };
    } catch (error) {
        logger.error('Error fetching global user-character state or rapport rule:', error);
        Sentry.captureException(error);
        throw error;
    }
}

export async function buildPrompt({
    characterId,
    content,
    modeId,
    threadId,
    userId
}: {
    characterId: string,
    content: string,
    modeId: string
    threadId: string,
    userId: string
}): Promise<Array<ChatCompletionMessageParam>> {
    try {
        const pineconeContext = await getPinconeContext({ characterId, content });
        const { globalState, rapportRule } = await globalUserCharacterStatePrompt({ userId, characterId });
        const { personaPrompt, modePromptModifier } = await getPersonaPromptAndModePromptModifier({ modeId, characterId });
        const { messages, summary } = await getMemoryContext({ threadId });
        const system = [personaPrompt, pineconeContext, modePromptModifier, rapportRule, globalState, summary].join('\n\n');
        const prompt = [
            { role: "system", content: system },
            ...messages.map(({ role, content }) => ({ role, content })),
            { role: "user", content }
        ] as ChatCompletionMessageParam[];

        return prompt;
    } catch (error) {
        logger.error('Error building prompt:', error);
        Sentry.captureException(error);
        throw error
    }
}

export async function broadcastToClients({
    threadId,
    evt,
    data
}: {
    threadId: string,
    evt: string,
    data: any
}) {
    try {
        if (!clients.has(threadId)) {
            logger.info(`No clients connected for thread ID: ${threadId}`);
            throw new OpenAIError(`No clients connected for thread ID: ${threadId}`);
        }
        const responses = clients.get(threadId);
        if (!responses) {
            logger.info(`No responses found for thread ID: ${threadId}`);
            throw new OpenAIError(`No responses found for thread ID: ${threadId}`);
        }
        for (const res of responses) {
            res.write(`event: ${evt}\ndata: ${JSON.stringify(data)}\n\n`);
        }
    } catch (error) {
        logger.error(`Error broadcasting to clients for thread ID ${threadId}: ${error}`);
        Sentry.captureException(error);
    }
}

export async function streamToOpenAI({
    content,
    threadId,
    userMessageId,
    assistantMessageId,
    userId,
    characterId,
    modeId,
}: {
    content: string,
    threadId: string,
    userMessageId: string,
    assistantMessageId: string,
    userId: string,
    characterId: string,
    modeId: string
}) {
    // Check if the thread exists
    const thread = await selectThread({
        threadId,
        userId
    });
    if (!thread) {
        broadcastToClients({
            threadId,
            evt: 'user_error',
            data: {
                error: `Thread does not exist`,
                characterId,
                userId
            }
        });
        throw new OpenAIError(`Thread with ID ${threadId} does not exist`);
    }

    let prompt: ChatCompletionMessageParam[] = []
    try {
        prompt = await buildPrompt({
            characterId,
            content,
            modeId,
            threadId,
            userId
        });
    } catch (error) {
        try {
            await deleteMessages([userMessageId, assistantMessageId]);
        } catch (deleteError) {
            logger.error(`Failed to delete messages for thread ID ${threadId}: ${deleteError}`);
        }

        try {
            await broadcastToClients({
                threadId,
                evt: 'user_error',
                data: {
                    error: 'Error streaming response from OpenAI',
                    characterId,
                    userId,
                    ...(envConfig.nodeEnv === 'development' ? { debug: error } : {})
                }
            });
        } catch (broadcastError) {
            logger.error(`Failed to broadcast error to clients for thread ID ${threadId}: ${broadcastError}`);
        }

        try {
            const responses = clients.get(threadId);
            if (responses) {
                responses.forEach(res => {
                    try {
                        res.end();
                    } catch (err) {
                        logger.warn(`Failed to end SSE response for thread ${threadId}: ${err}`);
                    }
                });
            }
            clients.delete(threadId);
        } catch (clientError) {
            logger.error(`Failed to remove clients for thread ID ${threadId}: ${clientError}`);
        }

        throw error;
    }

    // Create an AbortController to handle timeouts
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 30000); // 30-second timeout

    try {
        // Call OpenAI API to get the response stream
        const responseStream = await openai.chat.completions.create({
            model: 'gpt-4.1',
            messages: [...prompt],
            stream: true,
            max_completion_tokens: 1000, // Adjust as needed
            temperature: 0.7, // Adjust as needed
        }, {
            signal: controller.signal // Pass the AbortController's signal
        });

        let isUserMessagesUpdated = false;
        let aiResponse = '';
        let tokenCount = 0;
        const BATCH_SIZE = 30;

        // Process the response stream
        for await (const part of responseStream) {
            try {
                if (part.choices[0].delta.content) {
                    const delta = part.choices[0]?.delta?.content;
                    if (!delta) continue;
                    // Broadcast the delta to all connected clients
                    await broadcastToClients({
                        threadId,
                        evt: 'token',
                        data: { content: delta, characterId, userId }
                    });
                    // Partial update of the AI message in the database
                    aiResponse += delta;
                    tokenCount++;
                    if (tokenCount % BATCH_SIZE === 0) {
                        await supabase
                            .from('messages')
                            .update({ content: aiResponse, status: 'typing' })
                            .eq('id', assistantMessageId);
                    }
                    // Update the user message in the database
                    if (!isUserMessagesUpdated) {
                        await supabase
                            .from('messages')
                            .update({ status: 'completed' })
                            .eq('id', userMessageId);
                        isUserMessagesUpdated = true;
                    }
                }
            } catch (error) {
                // Broadcast error to clients
                await deleteMessages([userMessageId, assistantMessageId])
                await broadcastToClients({
                    threadId,
                    evt: 'assistant_error',
                    data: {
                        error: 'Error processing response part',
                        characterId,
                        userId,
                        ...(envConfig.nodeEnv === 'development' ? { debug: error } : {})
                    }
                });
                throw new OpenAIError('Error processing response part', error);
            }
        }

        // Finalize the AI message in the database
        if (assistantMessageId) {
            await supabase
                .from('messages')
                .update({ content: aiResponse, status: 'completed' })
                .eq('id', assistantMessageId);
        }

        // Update the thread's updated_at timestamp
        await supabase
            .from('threads')
            .update({ updated_at: new Date().toISOString() })
            .eq('id', threadId);

        // End broadcast
        await endBroadcast(threadId);

        // Call summarization
        await summarizeThread(threadId);
        // Call title generation
        await generateConversationTitle(threadId);
        // Update the last interaction type in the thread
        await updateLastInteractionType(threadId);
        await extractKeyFacts({threadId, userId, characterId})
    } catch (error) {
        if (controller.signal.aborted) {
            logger.error(`Stream aborted due to timeout for thread ID: ${threadId}`);
            await broadcastToClients({
                threadId,
                evt: 'assistant_error',
                data: {
                    error: 'Response stream timed out',
                    characterId,
                    userId
                }
            });
        } else {
            throw error;
        }
    } finally {
        clearTimeout(timeout); // Clear the timeout
    }
}


async function endBroadcast(threadId: string) {
    await broadcastToClients({
        threadId,
        evt: 'done',
        data: { message: 'Response completed', threadId }
    });

    const responses = clients.get(threadId);
    if (responses) {
        responses.forEach(res => {
            try {
                res.end();
            } catch (err) {
                logger.warn(`Failed to end SSE response for thread ${threadId}: ${err}`);
            }
        });
    }

    clients.delete(threadId);
}


async function updateLastInteractionType(threadId: string) {
    try {
        // get the last 6 messages
        const { data: messages, error: messagesError } = await supabase
            .from('messages')
            .select('role, content')
            .eq('fk_thread_id', threadId)
            .is('deleted_at', null)
            .in('status', ['completed'])
            .in('role', ['user', 'assistant'])
            .order('created_at', { ascending: false })
            .limit(6);
        if (messagesError && messagesError.code !== 'PGRST116') {
            logger.error('Error fetching messages for last interaction type', messagesError);
            return;
        }
        if (!messages || messages.length < 6) {
            logger.info(`Thread ${threadId} has less than 6 messages, skipping last interaction type update`);
            return;
        }
        const prompt = `Analyze the conversation between the user and assistant below and determine the type of last interaction.
            Return only one of the following values based on the interaction pattern:

            - ghosted: the assistant sent a message and the user hasn't replied for a long time  
            - unreplied_question: the assistant asked a question that hasn't been answered  
            - soft_closure: the assistant ended the chat with a reflective or conclusive message  
            - intro_only: the thread contains only an initial user message and no meaningful back-and-forth

            Output ONLY one of these values with no formatting or explanation.

            Conversation:
            ${messages.map(msg => `**${msg.role}:** ${msg.content}`).join('\n')}`;

        const { choices } = await openai.chat.completions.create({
            model: 'o4-mini',
            messages: [{ role: 'system', content: 'You are a conversation analyzer.' }, { role: 'user', content: prompt }],
            max_completion_tokens: 100,
            // temperature: 0.3,
        });
        const lastInteractionType = choices[0].message.content?.trim();
        if (lastInteractionType) {
            // update the thread with the last interaction type
            const { error: updateError } = await supabase
                .from('threads')
                .update({ last_interaction_type: lastInteractionType })
                .eq('id', threadId);
            if (updateError) {
                logger.error('Error updating last interaction type', updateError);
                return
            }
            logger.info(`Updated last interaction type for thread ID: ${threadId} - Type: ${lastInteractionType}`);
        }
    } catch (error) {
        logger.error(`Error updating last interaction type for thread ID ${threadId}: ${error}`);
        Sentry.captureException(error);
    }
}

async function extractKeyFacts({
    threadId,
    userId,
    characterId
}:{
    threadId: string,
    userId: string,
    characterId: string
}) {
    try {
        // ONLY fetch recent messages every 30th message
        const { error, count } = await supabase
            .from('messages')
            .select('id', { count: 'exact', head: true })
            .eq('fk_thread_id', threadId)
            .is('deleted_at', null)
            .in('status', ['completed'])
            .in('role', ['user', 'assistant']);

        if (error || count === null) {
            logger.error('Error counting messages for key facts extraction', error);
            return;
        }
        if (count % 30 !== 0) {
            logger.info(`Skipping key facts extraction for thread ID: ${threadId}, message count: ${count}`);
            return;
        }
        const { data: messages, error: messagesError } = await supabase
            .from('messages')
            .select('role, content')
            .eq('fk_thread_id', threadId)
            .is('deleted_at', null)
            .in('status', ['completed'])
            .in('role', ['user', 'assistant'])
            .order('created_at', { ascending: false })
            .limit(30);
        if (messagesError && messagesError.code !== 'PGRST116') {
            logger.error('Error fetching messages for key facts extraction', messagesError);
            return;
        }
        if (!messages || messages.length === 0) {
            logger.info(`No messages found for thread ID: ${threadId}, skipping key facts extraction`);
            return;
        }
        const prompt = `
            From the conversation below, extract up to 5 **concrete, personal facts** about the user 
            (e.g., preferences, experiences, goals, habits, relationships, work, feelings). 

            - Return them as a comma-separated list, short and specific. 
            - Do not include vague traits, generic statements, or information about others. 
            - If no clear personal facts are found, return "None". 

            Conversation:
            ${messages.map(msg => `**${msg.role}:** ${msg.content}`).join('\n')}

            Key Personal Facts:
            `;

        const { choices } = await openai.chat.completions.create({
            model: 'o4-mini',
            messages: [{ role: 'system', content: 'You are a helpful assistant that extracts key personal facts about the user from conversations.' }, { role: 'user', content: prompt }],
            max_completion_tokens: 500,
        });
        const keyFacts = choices[0].message.content?.trim();
        if (!keyFacts) {
            logger.info(`No key personal facts extracted for thread ID: ${threadId}`);
            return;
        }
        if (keyFacts.toLowerCase() === 'none') {
            logger.info(`No key personal facts found for thread ID: ${threadId}`);
            return;
        }
        // update the global user-character state with the new key facts
        const keyFactsUpdate = keyFacts.split(',').map(fact => fact.trim());
        const { error: updateError } = await supabase.rpc('prepend_text_to_key_facts', {
            p_user_id: userId,
            p_character_id: characterId,
            new_key_facts: keyFactsUpdate
        });
        if (updateError) {
            logger.error('Error updating global user-character state with key facts', updateError);
            return;
        }
        logger.info(`Extracted and updated key facts for thread ID: ${threadId} - Facts: ${keyFacts}`);
    } catch (error) {
        logger.error(`Error extracting key facts for thread ID ${threadId}: ${error}`);
        Sentry.captureException(error);
    }
}

export async function resetThreadMemory({
    threadId
}: {
    threadId: string
}) {
    try {
        // Reset the thread memory by deleting the existing summary
        await supabase
            .from('thread_memories')
            .update({
                summary: null,
            })
            .eq('fk_thread_id', threadId);
        logger.info(`Reset memory for thread ID: ${threadId}`);
    } catch (error) {
        throw error;
    }
}

export async function canSend(userId: string) {
    try {
        const { data, error } = await supabase.rpc('can_user_send', { p_user: userId });
        if (error && error.code !== 'PGRST116') {
            logger.error(`Error checking if user can send: ${error.message}`);
            throw new QueryError(`Error checking if user can send ${JSON.stringify(error)}`, error);
        }
        return data
    } catch (error) {
        throw error;
    }
}

export async function softClearConversation({
    threadId,
    userId
}: {
    threadId: string,
    userId: string
}) {
    try {
        // Soft delete all messages in the thread
        await supabase.from('messages')
            .update({
                status: 'deleted' as MessageStatus,
                deleted_at: new Date()
            })
            .eq('thread_id', threadId)
            .eq('fk_user_id', userId);

        logger.info(`Soft deleted conversation with ID: ${threadId} for user ID: ${userId}`);
    } catch (error) {
        throw error;
    }
}

export async function softDeleteMessages({
    threadIds,
    userId
}: {
    threadIds: string[],
    userId: string
}) {
    try {
        // Soft delete all messages in the threads
        const { error } = await supabase
            .from('messages')
            .update({
                status: 'deleted' as MessageStatus,
                deleted_at: new Date().toISOString()
            })
            .in('fk_thread_id', threadIds)
            .eq('fk_user_id', userId);
        if (error) {
            logger.error(`Error soft deleting messages: ${error.message}`);
            throw new QueryError(`Error soft deleting messages ${JSON.stringify(error)}`, error);
        }
        logger.info(`Soft deleted messages for threads: ${threadIds.join(', ')} for user ID: ${userId}`);
    } catch (error) {
        throw error;
    }
}

export async function hardDeleteThreadMemories(threadIds: string[]) {
    try {
        // Hard delete all memories in the threads
        const { error } = await supabase
            .from('thread_memories')
            .delete()
            .in('fk_thread_id', threadIds);
        if (error) {
            logger.error(`Error hard deleting thread memories: ${error.message}`);
            throw new QueryError(`Error hard deleting thread memories ${JSON.stringify(error)}`, error);
        }
        logger.info(`Hard deleted memories for threads: ${threadIds.join(', ')}`);
    } catch (error) {
        throw error;
    }
}

export async function softDeleteThreads({
    threadIds,
    userId
}: {
    threadIds: string[],
    userId: string
}) {
    try {
        // Soft delete the threads
        const { error } = await supabase
            .from('threads')
            .update({ deleted_at: new Date().toISOString() })
            .in('id', threadIds)
            .eq('fk_user_id', userId);
        if (error) {
            throw new QueryError(`Error soft deleting threads ${JSON.stringify(error)}`, error);
        }
        logger.info(`Soft deleted ${threadIds.length} threads for user ID: ${userId}`);

        // Soft delete all messages in the threads
        await softDeleteMessages({
            threadIds,
            userId
        });
        logger.info(`Soft deleted messages for threads: ${threadIds.join(', ')} for user ID: ${userId}`);

        // Delete all thread memories
        await hardDeleteThreadMemories(threadIds)
        logger.info(`Reset memories for threads: ${threadIds.join(', ')} for user ID: ${userId}`);
    } catch (error) {
        throw error;
    }
}

export async function selectThreads({
    page,
    userId,
    characterId,
    searchText,
    batch = 30
}: {
    page: number,
    userId: string,
    characterId: string | undefined,
    searchText: string | undefined,
    batch?: number
}) {
    try {
        const { data, error } = await supabase.rpc('fn_threads_history', {
            p_user_id: userId,
            p_character_id: characterId || null,
            p_search: searchText || null,
            p_offset: page * batch,
            p_limit: batch
        })

        if (error && error.code !== 'PGRST116') {
            throw new QueryError('Error fetching threads', error);
        }
        logger.info(`Fetched ${data.length} threads for user ID: ${userId}, page: ${page}`);
        return data || [];
    } catch (error) {
        throw error
    }
}