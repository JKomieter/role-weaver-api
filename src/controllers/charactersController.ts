import { NextFunction, Request, Response } from "express";
import { selectAllCharacters, selectCharacter } from "../services/charactersServices";


export async function getCharacters(req: Request, res: Response, next: NextFunction) {
  try {
    const characters = await selectAllCharacters()
    res.status(200).json({ characters });
  } catch (error) {
    next(error)
  }
}

export async function getCharacter(req: Request, res: Response, next: NextFunction) {
  try {
      const { id } = req.params;
      const character = await selectCharacter(id);
      if (!character) {
          res.status(404).json({ error: "Character not found" });
          return;
      }
      res.status(200).json({ character });
  } catch (error) {
    next(error)
  }
}