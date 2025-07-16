import supabase from "../db/client";
import { QueryError } from "../middleware/errorHandler";


export async function getUserDailyQuota(userId: string): Promise<{
    dailyQuota: number;
    dailyQuotaLeft: number;
}> {
    try {
        const {data, error} = await supabase.from('profiles')
            .select('daily_quota_left, daily_quota')
            .eq('id', userId)
            .single();
        if (error ) {
            throw new QueryError('Error fetching user daily quota', error);
        }

        return {
            dailyQuota: data.daily_quota,
            dailyQuotaLeft: data.daily_quota_left
        };
    } catch (error) {
        throw error
    }
}

export async function isUserPro(userId: string): Promise<boolean> {
    try {
        const { data, error } = await supabase
            .from('profiles')
            .select('pro_expires_at')
            .eq('id', userId)
            .single();
        if (error) {
            throw new QueryError('Error checking user pro status', error);
        }
        return data.pro_expires_at !== null && new Date(data.pro_expires_at) > new Date();
    } catch (error) {
        throw error;
    }
}

export async function getUserBoosts(userId: string): Promise<{
    turnsTotal: number;
    turnsRemaining: number;
}> {
    try {
        // accumulate all boosts from the boosts table that has a greater expires_at for that user 
        const { data, error } = await supabase
            .from('boosts')
            .select('turns_total, turns_remaining')
            .eq('fk_user_id', userId)
            .gt('expires_at', new Date().toISOString());
        if (error && error.code !== 'PGRST116') {
            throw new QueryError('Error fetching user boosts', error);
        }
        if (!data || data.length === 0) {
            return {
                turnsTotal: 0,
                turnsRemaining: 0
            };
        }
        const turnsTotal = data.reduce((acc, boost) => acc + boost.turns_total, 0);
        const turnsRemaining = data.reduce((acc, boost) => acc + boost.turns_remaining, 0);
        return {
            turnsTotal,
            turnsRemaining
        };
    } catch (error) {
        throw error;
    }
}