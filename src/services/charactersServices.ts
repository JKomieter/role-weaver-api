import supabase from "../db/client";
import { QueryError } from "../middleware/errorHandler";


export async function selectAllCharacters() {
    try {
        // Fetch characters and their associated modes from the database
        const {data, error} = await supabase
            .from('characters')
            .select(`
                *,
                modes (
                    id,
                    name,
                    description,
                    is_pro
                )    
            `);
        if (error) {
            throw new QueryError('Error fetching characters', error);
        }
        return data;
    } catch (error) {
        throw error;
    }
}

export async function selectCharacter(characterId: string) {
    try {
        // Fetch a specific character by ID and its associated modes
        const {data, error} = await supabase
            .from('characters')
            .select(`
                *,
                modes (
                    id,
                    name,
                    description,
                    is_pro
                )
            `)
            .eq('id', characterId)
            .single();
        if (error) {
            throw new QueryError('Error fetching character', error);
        }
        return data;
    } catch (error) {
        throw error;
    }
}   