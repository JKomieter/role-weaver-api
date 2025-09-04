import { Router } from "express";
import { waitlist } from "../controllers/messagingController";
import { body } from "express-validator";

const messagingRouter = Router();

messagingRouter.post(
    '/waitlist', 
    body('email').isEmail(), 
    body('name').isLength({ min: 1 }),
    waitlist);

export default messagingRouter;