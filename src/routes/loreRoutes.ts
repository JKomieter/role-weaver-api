import { Router } from "express";
import { param, query } from "express-validator";
import { getLore, getAllLores, getLoreVideoPresignedUrl } from "../controllers/loreController";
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



export default loreRouter;