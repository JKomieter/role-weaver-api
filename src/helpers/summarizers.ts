import { openai } from "../config/openai";
import logger from "../config/logger";
import supabase from "../db/client";
import { QueryError } from "../middleware/errorHandler";
import { Role } from "../types/queryTypes";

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

export async function summarizeThread(threadId: string) {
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
        const { data: msgs } = await supabase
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
            max_completion_tokens: 2000,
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