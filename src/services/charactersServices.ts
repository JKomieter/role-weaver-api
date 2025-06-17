import supabase from "../db/client";
import { QueryError } from "../middleware/errorHandler";
import { Character, CharacterDetails } from "../types/queryTypes";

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

/**
 * This function retrieves a character by its ID.
 * @param characterId 
 * @returns - A promise that resolves to a Character object if found, or throws an error if not found
 */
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

/**
 * This function retrieves character details by character ID.
 * @param characterId 
 * @returns - A promise that resolves to the character details if found, or throws an error if not found
 */
export async function getCharacterDetailsById(characterId: string)
:Promise<CharacterDetails> {
    try {
        const {data, error} = await supabase
            .from("character_details")
            .select("*")
            .eq("character_id", characterId)
            .single();
        if (error) {
            throw new QueryError("Error fetching character details", error);
        }
        return data;
    } catch (error) {
        throw error;
    }
}