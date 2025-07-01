import supabase from "../db/client";
import { QueryError } from "../middleware/errorHandler";


export async function getCharactersService() {
    try {
        const {data, error} = await supabase
            .from('characters')
            .select('*');
        if (error) {
            throw new QueryError('Error fetching characters', error);
        }
        return data;
    } catch (error) {
        throw error;
    }
}