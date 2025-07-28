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
            .select('*')
            .single();
        if (error) {
            throw new Error(`Error inserting user challenge: ${error.message}`);
        }
        return data;
    } catch (error) {
        throw error;
    }
}

export async function updateUserChallenge({
    userId,
    challengeId,
    last_input,
    isCorrect
}: {
    userId: string,
    challengeId: string,
    last_input: string,
    isCorrect: boolean
}) {
    try {
        const { data, error } = await supabase
            .from('user_challenges')
            .update({
                last_input,
                updated_at: new Date().toISOString(),
                result: isCorrect ? 'success' : 'failure',
                ...(isCorrect ? {
                    completed_at: new Date().toISOString()
                } : {})
            })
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

export async function answerProphecyRebuild({
    userId,
    challengeId,
    answer
}: {
    userId: string,
    challengeId: string,
    answer: string
}) {
    try {
        // get challenge
        const challenge = await selectChallenge(challengeId);
        // compare the answer with the challenge answer
        if (!challenge || challenge.type !== 'prophecy_rebuild') {
            throw new Error(`Challenge with ID ${challengeId} is not a prophecy rebuild challenge.`);
        }
        const correctOrder = (challenge.data as unknown as ProphecyRebuild).correct_order
        let isCorrect = true;
        if (JSON.stringify(answer) !== JSON.stringify(correctOrder)) {
            isCorrect = false;
        }
        // update the user challenge progress
        await updateUserChallenge({
            userId,
            challengeId,
            last_input: answer,
            isCorrect
        })

        return {
            isCorrect,
            feedback: isCorrect ? challenge.feedback.success : challenge.feedback.failure,
        };
    } catch (error) {
        throw error;
    }
}

export async function answerRedactedDossier({
    userId,
    challengeId,
    answer,
}: {
    userId: string,
    challengeId: string,
    answer: string,
}) {
    try {
        const challenge = await selectChallenge(challengeId);
        if (!challenge || challenge.type !== 'redacted_dossier') {
            throw new Error(`Challenge with ID ${challengeId} is not a redacted dossier challenge.`);
        }
        const correctAnswer = (challenge.data as unknown as RedactedDossier).correct_answer;
        let isCorrect = false;
        if (answer === correctAnswer) {
            isCorrect = true;
        }
        // update the user challenge progress
        await updateUserChallenge({
            userId,
            challengeId,
            last_input: answer,
            isCorrect
        });
        return {
            isCorrect,
            feedback: isCorrect ? challenge.feedback.success : challenge.feedback.failure,
        };
    } catch (error) {
        throw error;
    }
}

export async function answerSystemBreach({
    userId,
    challengeId,
    answer,
}: {
    userId: string,
    challengeId: string,
    answer: string,
}) {
    try {
        const challenge = await selectChallenge(challengeId);
        if (!challenge || challenge.type !== 'system_breach') {
            throw new Error(`Challenge with ID ${challengeId} is not a system breach challenge.`);
        }
        const correctAnswer = (challenge.data as unknown as SystemBreach).correct_answer;
        let isCorrect = false;
        if (answer === correctAnswer) {
            isCorrect = true;
        }
        // update the user challenge progress
        await updateUserChallenge({
            userId,
            challengeId,
            last_input: answer,
            isCorrect
        });
        return {
            isCorrect,
            feedback: isCorrect ? challenge.feedback.success : challenge.feedback.failure,
        };
    } catch (error) {
        throw error;
    }
}