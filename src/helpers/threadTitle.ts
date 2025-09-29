import supabase from "../db/client";
import { QueryError } from "../middleware/errorHandler";
import { openai } from "../config/openai";
import logger from "../config/logger";


export async function generateConversationTitle(threadId: string) {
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