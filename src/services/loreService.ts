import { GetObjectCommand } from "@aws-sdk/client-s3";
import supabase from "../db/client";
import { Lore } from "../types/queryTypes";
import s3Client from "../config/s3Client";
import { getSignedUrl } from "@aws-sdk/s3-request-presigner";
import { redis } from "../config/redis";


export async function selectLore(id: string) {
    try {
        const { data, error } = await supabase
            .from('lores')
            .select('*')
            .eq('id', id)
            .single();
        if (error) {
            throw new Error(`Error fetching lore with ID ${id}: ${error.message}`);
        }
        return data as unknown as Lore;
    } catch (error) {
        throw error;
        
    }
}

export async function getVideoPresignedUrl(key: string) {
    try {
        const command = new GetObjectCommand({
            Bucket: process.env.BUCKET_NAME!,
            Key: key,
        });
        const url = await getSignedUrl(s3Client, command, { expiresIn: 3600 });
        return url;
    } catch (error) {
        throw error;
    }
}

export async function selectAllLores() {
    try {
        const { data, error } = await supabase
            .from('lores')
            .select('*');
        if (error) {
            throw new Error(`Error fetching all lores: ${error.message}`);
        }
        return data as unknown as Lore[];
    } catch (error) {
        throw error;
    }
}
