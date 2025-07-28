import { NextFunction, Request, Response } from "express";
import { getVideoPresignedUrl, selectLore } from "../services/loreService";


export async function getLore(req: Request, res: Response, next:NextFunction) {
    try {
        const { id } = req.params;
        const lore = await selectLore(id);
        return res.status(200).json({ lore });
    } catch (error) {
        next(error);
        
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
        next(error);
    }
}