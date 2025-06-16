import supabase from "../db/client";
import { QueryError } from "../middleware/errorHandler";
import { Character } from "../types/queryTypes";

/**
 * This function retrieves characters based on the user's subscription status.
 * @param isPremium - A boolean indicating if the user has a premium subscription
 * @returns Character[] - An array of characters that the user has access to
 */
export async function getCharactersBasedOnSubscription(isPremium: boolean): Promise<Character[]> {
    try {
        const { data, error } = await supabase.from("characters")
            .select("*")
            .eq("is_premium", isPremium);
        if (error) {
            throw new QueryError("Error fetching characters based on subscription", error);
        }
        return data as Character[];
    } catch (error) {
        throw error;
    }
}

export async function getCharacterById(characterId: string): Promise<Character> {
    try {
        const { data, error } = await supabase
            .from("characters")
            .select("*")
            .eq("id", characterId)
            .single();
        if (error) {
            throw new QueryError("Error fetching character by ID", error);
        }
        return data as Character;
    } catch (error) {
        throw error
    }
}