import logger from "../config/logger";
import supabase from "../db/client";
import { QueryError } from "../middleware/errorHandler";
import { Message, Session } from "../types/queryTypes";


export async function selectSessionMessages(sessionId: string | undefined): Promise<Message[]> {
    if (sessionId === 'undefined' || !sessionId) {
        logger.info("Chat ID is undefined, returning empty array");
        return [];
    }
    try {
        const { data, error } = await supabase
            .from('messages')
            .select('*')
            .eq('fk_session_id', sessionId)
            .order('created_at', { ascending: true });
        if (error) {
            logger.error(`Error fetching chat messages: ${error.message}`);
            throw new QueryError('Error fetching chat messages', error);
        }
        logger.info(`Fetched ${data.length} messages for session ID: ${sessionId}`);
        return data;
    } catch (error) {
        throw error
    }
}

export async function selectSession(sessionId: string | undefined): Promise<Session | null> {
    if (sessionId === 'undefined' || !sessionId) {
        logger.info("Session ID is undefined, returning null");
        return null;
    }
    try {
        const { data, error } = await supabase
            .from('sessions')
            .select('*')
            .eq('id', sessionId)
            .single();
        if (error) {
            logger.error(`Error fetching session: ${error.message}`);
            throw new QueryError('Error fetching session', error);
        }
        logger.info(`Fetched session with ID: ${sessionId}`);
        return data;
    } catch (error) {
        throw error
    }
}

export async function getMode() {

}