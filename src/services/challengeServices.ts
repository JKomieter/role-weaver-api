import supabase from "../db/client";
import { Challenge, ProphecyRebuild, RedactedDossier, SystemBreach, UserChallenge } from "../types/queryTypes";


export async function selectChallenge(id: string) {
    try {
        const { data, error } = await supabase
            .from('challenges')
            .select('*')
            .eq('id', id)
            .single();
        if (error) {
            throw new Error(`Error fetching challenge with ID ${id}: ${error.message}`);
        }
        return data as unknown as Challenge;
    } catch (error) {
        throw error;

    }
}

export async function selectUserChallenge({
    userId, challengeId
}: { userId: string, challengeId: string }): Promise<UserChallenge | null> {
    try {
        console.log(`Fetching user challenge for userId: ${userId}, challengeId: ${challengeId}`);
        const { data, error } = await supabase
            .from('user_challenges')
            .select('*')
            .eq('fk_user_id', userId)
            .eq('fk_challenge_id', challengeId)
            .single();
        if (error && error.code !== 'PGRST116') { // PGRST116 means no data found
            throw new Error(`Error fetching user challenge: ${error.message}`);
        }
        return data || null;
    } catch (error) {
        throw error
    }
}

export async function insertUserChallenge({
    userId,
    challengeId,
}: {
    userId: string,
    challengeId: string,
}) {
    try {
        const { data, error } = await supabase
            .from('user_challenges')
            .insert({
                fk_user_id: userId,
                fk_challenge_id: challengeId,
                started_at: new Date().toISOString(),
            })
            .select('id')
            .single();
        if (error) {
            throw new Error(`Error inserting user challenge: ${error.message}`);
        }
        return data.id as string;
    } catch (error) {
        throw error;
    }
}

export async function updateUserChallenge({
    userChallengeId,
    userId,
    challengeId,
    isCorrect
}: {
    userChallengeId: string,
    userId: string,
    challengeId: string,
    isCorrect: boolean
}) {
    try {
        const { data, error } = await supabase
            .from('user_challenges')
            .update({
                updated_at: new Date().toISOString(),
                result: isCorrect ? 'success' : 'failure',
                ...(isCorrect ? {
                    completed_at: new Date().toISOString()
                } : {})
            })
            .eq('id', userChallengeId)
            .eq('fk_user_id', userId)
            .eq('fk_challenge_id', challengeId)
            .select('*')
            .single();
        if (error) {
            throw new Error(`Error updating user challenge: ${error.message}`);
        }
        return data;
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
            throw new Error(`Error fetching all challenges: ${error.message}`);
        }
        return data as unknown as Challenge[];
    } catch (error) {
        throw error;
    }
}

export async function selectAllUserChallenges({userId}: { userId: string }) {
    try {
        const { data, error } = await supabase
            .from('user_challenges')
            .select('*')
            .eq('fk_user_id', userId);
        if (error && error.code !== 'PGRST116') { // PGRST116 means no data found
            throw new Error(`Error fetching user challenges: ${error.message}`);
        }
        return (data || []) as unknown as UserChallenge[];
    } catch (error) {
        throw error;
    }
}