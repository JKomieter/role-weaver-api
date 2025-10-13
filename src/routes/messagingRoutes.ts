import { Router } from "express";
import { support, waitlist } from "../controllers/messagingController";
import { body } from "express-validator";

const messagingRouter = Router();

messagingRouter.post(
    '/waitlist', 
    body('email').isEmail(), 
    body('name').isLength({ min: 1 }),
    waitlist);

messagingRouter.post(
    '/support',
    body('email').isEmail(),
    body('name').isLength({ min: 1 }),
    body('message').isLength({ min: 1 }),
    support);

export default messagingRouter;