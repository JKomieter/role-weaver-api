import { Router } from "express";
import { waitlist } from "../controllers/messagingController";
import { body } from "express-validator";

const messagingRouter = Router();

messagingRouter.post('/waitlist', body('email').isEmail(), body('name').optional().isString(), waitlist);

export default messagingRouter;