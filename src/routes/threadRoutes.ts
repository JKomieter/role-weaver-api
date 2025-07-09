import { Router } from "express";
import { getThread } from "../controllers/threadController";
import { param } from "express-validator";

const threadRouter = Router();

threadRouter.get("/:id", param('id'), getThread);

export default threadRouter;