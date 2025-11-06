import { Router } from "express";
import { body, param, query } from "express-validator";
import { getLore, getAllLores, getLoreVideoPresignedUrl, incrementLoreViews, feedback } from "../controllers/loreController";
import protect from "../config/auth";

const loreRouter = Router();

loreRouter.use(protect)

loreRouter.get(
    '/all',
    getAllLores
);

loreRouter.get(
    '/:id',
    param('id').isUUID(),
    getLore
)

loreRouter.get(
    '/:id/video-presigned-url',
    param('id').isUUID(),
    query('key').isString().notEmpty(),
    getLoreVideoPresignedUrl
);

loreRouter.post(
    '/:id/increment-views',
    param('id').isUUID(),
    incrementLoreViews
);

loreRouter.post(
    '/:id/feedback',
    body('reaction'),
    body('note').optional(),
    param('id').isUUID(),
    feedback
)

export default loreRouter;