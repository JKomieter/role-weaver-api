import supabase from "../db/client";
import { QueryError } from "../middleware/errorHandler";

/**
 * This function checks if a user has a premium subscription.
 * @param userId - The ID of the user to check
 * @returns 
 */
export async function isPremiumUser(userId: string): Promise<boolean> {
    try {
        const { data, error } = await supabase.from("profiles")
            .select("subscription_status")
            .eq("id", userId)
            .single();
        if (error) {
            throw new QueryError("Error fetching user subscription status", error);
        }
        return data.subscription_status === "premium";
    } catch (error) {
        throw error;
    }
}

/**
 * This function retrieves the current number of free turns a user has.
 * @param userId - The ID of the user to get the current free turns for
 * @returns Promise<number> - The current number of free turns the user has
 */
export async function getUserCurrentFreeTurns(userId: string): Promise<number> {
    try {
        const { data, error } = await supabase.from("profiles")
            .select("current_free_turns")
            .eq("id", userId)
            .single();
        if (error) {
            throw new QueryError("Error fetching user current turns", error);
        }
        return data.current_free_turns;
    } catch (error) {
        throw error;
    }
}

/**
 * This function reduces the user's free turns by one.
 * @param userId 
 */
export async function reduceUserFreeTurns(
    userId: string,
) {
    try {
        console.log(`Reducing free turns for user: ${userId}`);
        const {error} = await supabase
            .rpc("decrement_free_turns", { p_user_id: userId });
        if (error) {
            console.error(`Error reducing free turns for user: ${userId}`, error);
            throw new Error(error.message)
        }
        console.log(`Reduced free turns for user: ${userId}`);
    } catch (error) {
        throw error;
    }
}