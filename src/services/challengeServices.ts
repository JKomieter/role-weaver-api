import logger from "../config/logger";
import supabase from "../db/client";
import { QueryError } from "../middleware/errorHandler";
import { Challenge, ChallengeAttempt } from "../types/queryTypes";


export async function selectChallenge(id: string) {
    try {
        const { data, error } = await supabase
            .from('challenges')
            .select('*')
            .eq('id', id)
            .single();
        if (error) {
            throw new QueryError('Error fetching challenge', error);
        }
        return data as unknown as Challenge;
    } catch (error) {
        throw error;

    }
}

export async function selectChallengeAttempt({
    userId, challengeId
}: { userId: string, challengeId: string }): Promise<ChallengeAttempt | null> {
    try {
        const { data, error } = await supabase
            .from('challenge_attempts')
            .select('*')
            .eq('fk_user_id', userId)
            .eq('fk_challenge_id', challengeId)
            .single();
        if (error && error.code !== 'PGRST116') { // PGRST116 means no data found
            throw new QueryError('Error fetching challenge attempt', error);
        }
        return data || null;
    } catch (error) {
        throw error
    }
}

export async function insertChallengeAttempt({
    userId,
    challengeId,
    isCorrect
}: {
    userId: string,
    challengeId: string,
    isCorrect: boolean
}) {
    try {
        const {error} = await supabase
            .from('challenge_attempts')
            .upsert({
                fk_user_id: userId,
                fk_challenge_id: challengeId,
                result: isCorrect ? 'success' : 'failure',
                updated_at: new Date().toISOString()
            });
        if (error) {
            throw new QueryError('Error inserting challenge attempt', error);
        }
    } catch (error) {
        throw error;
    }
}

export async function selectAllChallenges() {
    try {
        const { data, error } = await supabase
            .from('challenges')
            .select('*');
        if (error) {
            throw new QueryError('Error fetching challenges', error);
        }
        return data as unknown as Challenge[];
    } catch (error) {
        throw error;
    }
}

export async function selectAllChallengeAttempts({ userId }: { userId: string }) {
    try {
        const { data, error } = await supabase
            .from('challenge_attempts')
            .select('*')
            .eq('fk_user_id', userId);
        if (error && error.code !== 'PGRST116') { // PGRST116 means no data found
            throw new QueryError('Error fetching challenge attempts', error);
        }
        return (data || []) as unknown as ChallengeAttempt[];
    } catch (error) {
        throw error;
    }
}

export async function updateRapport({
    isCorrect,
    userId,
    characterId
}: {
    isCorrect: boolean,
    userId: string,
    characterId: string
}) {
    try {
        // get the current rapport score
        const { data: rapportData, error: rapportError } = await supabase
            .from('rapports')
            .select('id, score')
            .eq('fk_user_id', userId)
            .eq('fk_character_id', characterId)
            .single();
        if (rapportError && rapportError.code === 'PGRST116') { // PGRST116 means no data found
            // create a new rapport entry
            await supabase
                .from('rapports')
                .insert({
                    fk_user_id: userId,
                    fk_character_id: characterId,
                    score: isCorrect ? 1 : -1
                });
            return;
        } else if (rapportError) {
            throw new QueryError('Error fetching rapport', rapportError);
        }

        // update the rapport score
        // increase by 1 if correct, decrease by 1 if incorrect
        // 2 >= score >= -2
        const newScore = Math.max(-2, Math.min(2, (rapportData?.score || 0) + (isCorrect ? 1 : -1)));
        await supabase
            .from('rapports')
            .update({ score: newScore })
            .eq('fk_user_id', userId)
            .eq('fk_character_id', characterId)

    } catch (error) {
        logger.error('Error updating rapport:', error);
    }
}