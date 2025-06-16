import { validationResult } from "express-validator";
import { NextFunction, Request, Response } from "express";
import logger from "@/logger";

export function handleValidation(req: Request, res: Response, next: NextFunction) {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
        logger.error('Validation errors:', errors.array());
        res.status(400).send({ 
            success: false,
            error: {
                message: 'Validation failed',
                details: errors.array()
            }
        });
        return;
    }
    next();
}