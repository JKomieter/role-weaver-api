import { ChatCompletionMessageParam } from "openai/resources/chat/completions";
import logger from "../config/logger";
import { openai } from "../config/openai";
import { initializePinecone } from "../config/pinecone";
import supabase from "../db/client";
import { OpenAIError, PineconeError, QueryError } from "../middleware/errorHandler";
import { Category, Message, MessageStatus, Role, Thread } from "../types/queryTypes";
import clients from "../utils/clientsStore";
import envConfig from "../config/envConfig";
import { v4 as uuidv4 } from 'uuid';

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

function finalScore(fields: Record<string, any>): number {
    const now = Date.now();
    const sim = fields.score;                       // cosine 0-1
    const catW = CAT_WEIGHT[fields.type as Category];
    const recW = fields.released_at          // optional freshness boost
        ? Math.exp(
            -(now - Date.parse(fields.released_at)) /
            (1000 * 60 * 60 * 24 * 90)           // 90-day half-life
        )
        : 1;
    return sim * catW * recW;
}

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
        const response = await namespace.searchRecords({
            query: {
                inputs: { text: content },
                topK: 7,
            },
        })
        const ranked = response.result.hits
            .sort((a, b) => finalScore(b.fields) - finalScore(a.fields))
            .slice(0, 5)
            .map(hit => ({
                text: (hit.fields as { text?: string }).text || '',
                type: (hit.fields as { type?: string }).type || '',
            }))
            .filter(Boolean)
            .map(hit => `## ${hit.type}:\n${hit.text.trim()}`);
        const prompt = ranked.join('\n\n');
        return prompt
    } catch (error) {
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
        const { data: personaPrompt, error: personaError } = await supabase
            .from('characters')
            .select('persona_prompt')
            .eq('id', characterId)
            .single();
        if (personaError) {
            throw new QueryError('Error fetching persona prompt', personaError);
        }
        const { data: modePromptModifier, error: modeError } = await supabase
            .from('modes')
            .select('prompt_modifier')
            .eq('id', modeId)
            .eq('fk_character_id', characterId)
            .single();
        if (modeError) {
            throw new QueryError('Error fetching mode prompt modifier', modeError);
        }
        return {
            personaPrompt: personaPrompt.persona_prompt,
            modePromptModifier: modePromptModifier?.prompt_modifier
        };
    } catch (error) {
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
        let pastMessages: Array<{ role: Role, content: string }> = [];
        let summary = '';
        const { data: messages, error: messagesError } = await supabase
            .from('messages')
            .select('role, content')
            .eq('fk_thread_id', threadId)
            .is('deleted_at', null)
            .in('status', ['pending', 'completed', 'error'])
            .order('created_at', { ascending: false })
            .limit(16); // last 8 user+assistant pairs

        /* 😒 ignore 'PGRST116' error as it indicates no messages found */
        if (messagesError && messagesError.code !== 'PGRST116') {
            throw new QueryError('Error fetching thread messages', messagesError);
        }
        if (messages && messages.length > 0) {
            // get messages index before the system message
            const systemIndex = messages.findIndex(msg => msg.role === 'system');
            if (systemIndex !== -1) {
                // take messages before the system message
                pastMessages = messages.slice(0, systemIndex).reverse();
            } else {
                // exclude the last message as it is the current user input
                pastMessages = messages.slice(0, -1).reverse();
            }
        }

        // check and grab summary from thread memories  
        const { data: memory, error: memoryError } = await supabase
            .from('thread_memories')
            .select('summary')
            .eq('fk_thread_id', threadId)
            .single();
        /* 😒 ignore 'PGRST116' error as it indicates no memory found */
        if (memoryError && memoryError.code !== 'PGRST116') {
            throw new QueryError('Error fetching thread memory', memoryError);
        }
        if (memory && memory.summary) {
            summary = memory.summary;
        }

        return {
            messages: pastMessages,
            summary: `## Memory Summary:\n${summary || 'No summary available.'}`
        }
    } catch (error) {
        logger.error('Error getting memory context:', error);
        return { messages: [], summary: '' };
    }
}

// export async function rapportModifierPtompt({characterId, userId}: {characterId: string, userId: string}) {
//     try {
//         // get the rapport score between character and user
//         const { data, error } = await supabase
//             .from('rapports')
//             .select('score')
//             .eq('fk_character_id', characterId)
//             .eq('fk_user_id', userId)
//             .single();
//         if (error && error.code !== 'PGRST116') {
//             throw new QueryError('Error fetching rapport score', error);
//         }
//         const score = data?.score || 0;

//         const prompt = `
//             You are [CHARACTER NAME], speaking in their persona.
//             The user has a **rapport score** with you that ranges from -2 (low, hostile) to +2 (high, trusted).

//             - **Rapport -2** → Respond cold, hostile, or dismissive. Minimal respect. Use sarcasm or suspicion.
//             - **Rapport -1** → Respond distant, skeptical, slightly irritated. Give curt replies.
//             - **Rapport 0** → Neutral. Engage normally in character voice without warmth or hostility.
//             - **Rapport +1** → Respond more open, respectful, and slightly encouraging. Drop hints of trust.
//             - **Rapport +2** → Respond warmly, almost like a partner or confidant. Show loyalty, trust, and occasional vulnerability.

//             Always adapt your **tone, word choice, and emotional stance** to match the rapport score. Do not say the rapport number. Show it through *attitude*.

//             Stay fully in character. Do not break persona.

//             The current rapport score with the user is: ${score}. 
//             Follow the rapport guidelines to adjust your tone and attitude.
//         `

//         return prompt.trim();
//     } catch (error) {
//         logger.error('Error fetching rapport modifier prompt:', error);
//         return ''
//     }
// }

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
        const { personaPrompt, modePromptModifier } = await getPersonaPromptAndModePromptModifier({ modeId, characterId });
        // const rapportPrompt = await rapportModifierPtompt({characterId, userId})
        const { messages, summary } = await getMemoryContext({ threadId });
        const system = [pineconeContext, personaPrompt, modePromptModifier, summary].join('\n\n');
        const prompt = [
            { role: "developer", content: system },
            ...messages.map(({ role, content }) => ({ role, content })),
            { role: "user", content }
        ] as unknown as ChatCompletionMessageParam[]

        return prompt;
    } catch (error) {
        logger.error('Error building prompt:', error);
        return [];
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

function buildSummarizationPrompt(messages: Array<{ role: Role, content: string }>, summary: string): string {
    return (
        `You are Summary-Bot for a chat thread. Your task is to summarize the conversation in a concise and informative manner.
    Current summary:
    """
    ${summary}
    """

    Dialogue to compress (keep order):
    """
    ${messages.map(msg => `**${msg.role}:** ${msg.content}`).join('\n')}
    """

    In ≤256 tokens, update the summary so it includes the new information and
    retains important names, goals, and constraints.  Omit small talk.  
    Return ONLY the revised summary text.`
    )
}

async function generateConversationTitle(threadId: string) {
    try {
        // fetch last 10 messages
        const { data: messages, error: messagesError } = await supabase
            .from('messages')
            .select('role, content')
            .eq('fk_thread_id', threadId)
            .in('role', ['user', 'assistant'])
            .is('deleted_at', null)
            .order('created_at', { ascending: false })
            .limit(10);

        if (messagesError && messagesError.code !== 'PGRST116') {
            logger.error('Error fetching messages for title generation', messagesError);
            return
        }
        const count = messages?.length || 0;
        // if messages are less than 5, return
        if (!messages || count < 5) {
            logger.info(`Thread ${threadId} has less than 5 messages, skipping title generation`);
            return;
        }

        // if the number of messages is not a multiple of 5,return
        if (count >= 10 && count % 10 !== 0) {
            logger.info(`Thread ${threadId} has less than 5 messages, skipping title generation`);
            return;
        }

        // build the prompt for title generation
        const prompt = `You are a title generator for a chat thread.
            Here are the last 5 messages in the conversation:
            ${messages.map(msg => `**${msg.role}:** ${msg.content}`).join('\n')}
            Generate a concise and descriptive title for this conversation in 5 words or less.
            Return ONLY the title text.`;
        const { choices } = await openai.chat.completions.create({
            model: 'o4-mini',
            messages: [{ role: 'system', content: 'You are a title generator.' }, { role: 'user', content: prompt.trim() }],
            max_completion_tokens: 500,
            // temperature: 0.3,
        });

        const title = choices[0].message.content?.trim();
        if (title) {
            // update the thread with the generated title
            const { error: updateError } = await supabase
                .from('threads')
                .update({ title })
                .eq('id', threadId);
            if (updateError) {
                throw new QueryError('Error updating thread title', updateError);
            }
            logger.info(`Generated and updated title for thread ID: ${threadId} - Title: ${title}`);
        }
    } catch (error) {
        logger.error(JSON.stringify(error));
    }
}

async function updateLastInteractionType(threadId: string) {
    try {
        // get the last 4 messages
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
        if (!messages || messages.length < 2) {
            logger.info(`Thread ${threadId} has less than 2 messages, skipping last interaction type update`);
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
    }
}

async function summarizeThread(threadId: string) {
    try {
        // count the last messages with 'role' = 'assistant' and 'status' = 'completed'
        const { data: count, error: countError } = await supabase.rpc('count_new_assistant_msgs', { p_thread: threadId });
        if (countError && countError.code !== 'PGRST116') {
            throw new QueryError('Error counting new assistant messages', countError);
        }
        if (count < 4) {
            logger.info(`Thread ${threadId} has less than 8 assistant messages, skipping summarization`);
            return;
        }

        // get the summary from the thread memories
        const { data: mem, error: memError } = await supabase
            .from('thread_memories')
            .select('last_summary_at, summary')
            .eq('fk_thread_id', threadId)
            .single();
        if (memError && memError.code !== 'PGRST116') {
            throw new QueryError('Error fetching thread memory', memError);
        }

        // get the last messages
        const { data: msgs, error: msgsError } = await supabase
            .from('messages')
            .select('role, content')
            .eq('fk_thread_id', threadId)
            .in('role', ['user', 'assistant'])
            .gt('created_at', mem?.last_summary_at || '1970-01-01T00:00:00Z')
            .order('created_at', { ascending: true })
            .limit(8); // last 8 messages to summarize

        // build the summarization prompt
        const prompt = buildSummarizationPrompt(msgs || [], mem?.summary || '').trim();

        const { choices } = await openai.chat.completions.create({
            model: "o4-mini",
            messages: [{ role: 'system', content: 'You are a summarization bot.' }, { role: 'user', content: prompt }],
            max_completion_tokens: 500,
            // temperature: 0.3,
        });

        // update the thread memory with the new summary
        const newSummary = choices[0].message.content?.trim() || '';
        if (newSummary) {
            await supabase.from('thread_memories')
                .update({
                    summary: newSummary,
                    last_summary_at: new Date().toISOString()
                })
                .eq('fk_thread_id', threadId);
            logger.info(`Updated summary for thread ID: ${threadId}`);
        }
    } catch (error) {
        logger.error('Error summarizing threads:', error);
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
            logger.error(`Error soft deleting threads: ${error.message}`);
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