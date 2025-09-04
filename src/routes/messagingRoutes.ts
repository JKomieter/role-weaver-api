import { Router } from "express";
import { waitlist } from "../controllers/messagingController";
import { body } from "express-validator";

const messagingRouter = Router();

messagingRouter.post(
    '/waitlist', 
    body('email').isEmail(), 
    waitlist);

export default messagingRouter;