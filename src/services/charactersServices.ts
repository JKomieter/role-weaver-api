import supabase from "../db/client";
import { QueryError } from "../middleware/errorHandler";
import { CaseHistory, Challenge, Lore } from "../types/queryTypes";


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
                about,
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

export async function selectCharacterCaseHistories(characterId: string) {
    try {
        // Fetch case history for a specific character
        const { data, error } = await supabase
            .from('case_histories')
            .select('*')
            .eq('fk_character_id', characterId)
            
        if (error && error.code !== 'PGRST116') {
            throw new QueryError('Error fetching character case history', error);
        }
        return (data || []) as unknown as CaseHistory[];
    } catch (error) {
        throw error;
    }
}

export async function selectCharacterLores(characterId: string) {
    try {
        const { data, error } = await supabase
            .from('lores')
            .select('*')
            .eq('fk_character_id', characterId)
            .order('order', { ascending: true });
        if (error && error.code !== 'PGRST116') {
            throw new QueryError('Error fetching character lores', error);
        }
        return (data || []) as unknown as Lore;
    } catch (error) {
        throw error;
    }
}

export async function selectCharacterChallenges(characterId: string) {
    try {
        const { data, error } = await supabase
            .from('challenges')
            .select('*')
            .eq('fk_character_id', characterId)
            .order('order', { ascending: true });
        if (error && error.code !== 'PGRST116') {
            throw new QueryError('Error fetching character challenges', error);
        }
        return (data || []) as unknown as Challenge[];
    } catch (error) {
        throw error;
    }
}

export async function selectAllCaseHistories() {
    try {
        // Fetch all case histories
        const { data, error } = await supabase
            .from('case_histories')
            .select('*');
        if (error) {
            throw new QueryError('Error fetching all case histories', error);
        }
        return (data || []) as unknown as CaseHistory[];
    } catch (error) {
        throw error;
    }
}