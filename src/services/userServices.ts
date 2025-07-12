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