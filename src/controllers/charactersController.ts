import { NextFunction, Request, Response } from "express";
import { getCharactersService } from "../services/charactersServices";


export async function getCharacters(req: Request, res: Response, next: NextFunction) {
  try {
    const characters = await getCharactersService();
    res.status(200).json({ characters });
  } catch (error) {
    next(error)
  }
}

