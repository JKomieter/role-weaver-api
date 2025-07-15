import supabase from "../db/client";
import { QueryError } from "../middleware/errorHandler";


export async function selectAllCharacters() {
    try {
        // Fetch characters and their associated modes from the database
        const {data, error} = await supabase
            .from('characters')
            .select(`
                id,
                title,
                first_name,
                last_name,
                description,
                avatar_url,
                is_pro,
                accent_color,
                tagline,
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

export async function isModePro(modeId: string): Promise<boolean> {
    try {
        // Check if a mode is pro
        const { data, error } = await supabase
            .from('modes')
            .select('is_pro')
            .eq('id', modeId)
            .single();
        if (error) {
            throw new QueryError('Error checking mode pro status', error);
        }
        return data.is_pro;
    } catch (error) {
        throw error;
    }
}