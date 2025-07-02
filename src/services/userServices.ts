import supabase from "../db/client";


export async function getUserDailyQuota(userId: string): Promise<{
    dailyQuota: number;
    remainingQuota: number;
}> {
    try {
        const DAILY_QUOTA = 20;
        const {data, error} = await supabase.from('profiles')
            .select('remaining_quota')
            .eq('id', userId)
            .single();
        if (error) {
            throw new Error(`Error fetching user quota: ${error.message}`);
        }
        const remainingQuota = data.remaining_quota;
        return {
            dailyQuota: DAILY_QUOTA,
            remainingQuota: remainingQuota
        };
    } catch (error) {
        throw error
    }
}