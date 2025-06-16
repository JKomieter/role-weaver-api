import { Router } from "express";
import auth from "../config/auth";
import {getCurrentFreeTurns} from "../controllers/userController";

const userRouter = Router();

// Middleware to protect routes
userRouter.use(auth);

userRouter.get('/current-free-turns', getCurrentFreeTurns);

export default userRouter;