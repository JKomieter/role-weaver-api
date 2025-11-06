import { NextFunction, Request, Response } from "express";
import { getVideoPresignedUrl, selectAllLores, selectLore } from "../services/loreService";
import { redis } from "../config/redis";
import supabase from "../db/client";


export async function getLore(req: Request, res: Response, next: NextFunction) {
    try {
        const { id } = req.params;
        const lore = await selectLore(id);
        return res.status(200).json({ lore });
    } catch (error) {
        if (!res.headersSent) next(error);;

    }
}

export async function getLoreVideoPresignedUrl(req: Request, res: Response, next: NextFunction) {
    try {
        const { id } = req.params;
        const { key } = req.query as { key: string };
        const lore = await selectLore(id);
        if (!lore) {
            return res.status(404).json({ error: "Lore not found" });
        }
        const videoUrl = await getVideoPresignedUrl(key);
        return res.status(200).json({ videoUrl });
    } catch (error) {
        if (!res.headersSent) next(error);;
    }
}

export async function getAllLores(req: Request, res: Response, next: NextFunction) {
    try {
        const lores = await selectAllLores()
        return res.status(200).json({ lores });
    } catch (error) {
        if (!res.headersSent) next(error);;
    }
}


export async function incrementLoreViews(req: Request, res: Response, next: NextFunction) {
    try {
        const { id } = req.params;
        const userId = res.locals.userId;
        const userHasViewedLore = await redis.sismember(`lore:${id}:views`, userId);
        if (userHasViewedLore === 1) return 0; // User has already viewed this lore, no need to increment views
        await redis.sadd(`lore:${id}:views`, userId);
        // get lore views
        const { data, error } = await supabase
            .from('lores')
            .select('views')
            .eq('id', id)
        if (error && error.code !== 'PGRST116') {
            throw new Error(`Error fetching lore views: ${error.message}`);
        }
        const views = data?.[0]?.views || 0;
        const { error: updateError } = await supabase
            .from('lores')
            .update({ views: views + 1 })
            .eq('id', id);
        if (updateError) {
            throw new Error(`Error updating lore views: ${updateError.message}`);
        }
        return views + 1;
    } catch (error) {
        if (!res.headersSent) next(error);;

    }
}

export async function feedback(req: Request, res: Response, next: NextFunction) {
    try {
        const { reaction, note} = req.body;
        const userId = res.locals.userId;
        const id = req.params.id

        await supabase.from('lore_feedback')
            .insert({
                fk_lore_id: id,
                fk_user_id: userId,
                note: note || null,
                reaction
            });

        res.send('Feedback received successfully')
    } catch (error) {
        if (!res.headersSent) next(error);;
    }
}