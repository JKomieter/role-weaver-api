import { Router } from "express";
import { getSession } from "../controllers/sessionController";

const sessionRouter = Router();

sessionRouter.get("/:sessionId", getSession);

export default sessionRouter;