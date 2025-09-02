// src/jobs/followUps.ts
import * as cron from 'cron';
import supabase from '../db/client';
import logger from '../config/logger';
import { ChatCompletionMessageParam } from 'openai/resources/chat/completions';
import { openai } from '../config/openai';
import sendPushNotification from '../utils/sendPushNotification';

interface LastMessage {
    content: string;
    role: 'user' | 'assistant';
    created_at: string;
}

interface FollowUpThread {
    id: string;
    fk_user_id: string;
    fk_character_id: string;
    last_interaction_type: string;
    title: string;
}

async function notificationHeading(characterId: string) {
    const headings = {
        "Kira": [
            "Wanna breach again?",
            "Tap in. Truth's hot.",
            "Still watching. You?"
        ],
        "Rex": [
            "Case ain't closed",
            "Still got a lead.",
            "Back in or backing out?"
        ],
        "Elara": [
            "The stars stirred again.",
            "Shall we continue?",
            "Whispers return..."
        ],
        "Friend": [
            "Hey there, friend!",
            "Thoughts on our last chat?",
            "Ready to dive back in?"
        ]
    }

    // get character first name
    const { data, error } = await supabase
        .from('characters')
        .select('first_name')
        .eq('id', characterId)
        .single();
    if (error) {
        logger.error('Error fetching character first name:', error);
        return 'Follow-up';
    }
    const firstName = (data?.first_name as keyof typeof headings) || 'Friend';
    // pick a random heading from the character's list
    const characterHeadings = headings[firstName] || headings['Friend'];
    const randomIndex = Math.floor(Math.random() * characterHeadings.length);
    return characterHeadings[randomIndex];
}

// Fetch threads eligible for follow-up
async function fetchEligibleThreads(): Promise<FollowUpThread[]> {
    const { data, error } = await supabase.rpc('fetch_eligible_threads_for_followup');
    if (error) {
        logger.error('RPC error:', error);
        return [];
    }
    return data || [];
}

// Pull last user and assistant messages for context
async function pullLastMessages(threadId: string) {
    const { data, error } = await supabase
        .from('messages')
        .select('content, role, created_at')
        .eq('fk_thread_id', threadId)
        .order('created_at', { ascending: false })
        .limit(4);
    if (error) {
        logger.error('Error fetching messages:', error);
        return []
    }

    return data
}

// Get character's persona prompt
async function getCharacterPushNotificationPrompt(characterId: string): Promise<string> {
    const { data, error } = await supabase
        .from('characters')
        .select('push_notification_prompt')
        .eq('id', characterId)
        .single();

    if (error) {
        logger.error('Error fetching character prompt:', error);
        return '';
    }
    return data?.push_notification_prompt || '';
}

async function getUserName(userId: string): Promise<string> {
    const { data, error } = await supabase
        .from('profiles')
        .select('username')
        .eq('id', userId)
        .single();
    if (error) {
        logger.error('Error fetching user name:', error);
        return '';
    }
    return data?.username || '';
}

// Generate follow-up message
async function generateFollowUpMessage(
    prompt: string,
    lastMessages: LastMessage[],
): Promise<string | null> {
    try {
        const messages: ChatCompletionMessageParam[] = [
            { role: 'system', content: prompt },
            ...lastMessages.map(msg => ({
                role: msg.role,
                content: msg.content
            }))
        ];

        const completion = await openai.chat.completions.create({
            model: 'o4-mini',
            messages,
            temperature: 0.6,
            max_completion_tokens: 1000
        });

        return completion.choices[0]?.message?.content?.trim() || null;
    } catch (error) {
        logger.error('OpenAI error:', error);
        return null;
    }
}

function sleep(ms: number) {
    return new Promise(resolve => setTimeout(resolve, ms));
}

// Main follow-up logic
const followUps = new cron.CronJob(
    '0 * * * *',
    async () => {
        logger.info('Follow-up job started.');
        const threads = await fetchEligibleThreads();
        if (!threads || threads.length === 0) {
            logger.info('No eligible threads for follow-up.');
            return;
        }
        const characterSpecificPromptMap = new Map<string, string>();
        for (const thread of threads) {
            await sleep(800)
            try {
                const lastMessages = await pullLastMessages(thread.id);
                if (!lastMessages || lastMessages.length === 0) {
                    logger.info(`No messages found for thread ${thread.id}`);
                    continue;
                }

                let characterPushNotificationPrompt = ``;
                if (!characterSpecificPromptMap.has(thread.fk_character_id)) {
                    characterPushNotificationPrompt = await getCharacterPushNotificationPrompt(thread.fk_character_id);
                    characterSpecificPromptMap.set(thread.fk_character_id, characterPushNotificationPrompt);
                } else {
                    characterPushNotificationPrompt = characterSpecificPromptMap.get(thread.fk_character_id) || '';
                }

                // const userName = await getUserName(thread.fk_user_id);
                const followUp = await generateFollowUpMessage(characterPushNotificationPrompt, lastMessages);
                if (!followUp) continue;

                // Save follow-up message
                await supabase.from('messages').insert({
                    fk_thread_id: thread.id,
                    role: 'assistant',
                    content: followUp,
                    fk_user_id: thread.fk_user_id,
                    fk_character_id: thread.fk_character_id,
                    status: 'completed',
                    is_follow_up: true
                });

                // update the thread's updated_at timestamp
                await supabase.from('threads').update({
                    updated_at: new Date().toISOString()
                }).eq('id', thread.id);

                // Log follow-up attempt
                const { error: logError, data } = await supabase.from('follow_up_logs').insert({
                    fk_thread_id: thread.id,
                    message: followUp,
                    sent_at: new Date().toISOString(),
                    fk_user_id: thread.fk_user_id,
                }).select('id').single();
                if (logError) {
                    logger.error('Error inserting follow_up_log:', logError);
                }
                logger.info("Follow up log created:", data?.id);

                // Notify user (push or email)
                await sendPushNotification({
                    name: 'Follow-up Notification',
                    headings: await notificationHeading(thread.fk_character_id),
                    contents: followUp,
                    included_segments: ['Active Subscriptions'],
                });
            } catch (err) {
                logger.error(`Error processing thread ${thread.id}:`, err);
            }
        }

        logger.info('Follow-up job completed.');
    },
    null,
    true,
    'America/New_York'
);

followUps.start();
export default followUps;