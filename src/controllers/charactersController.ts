import { NextFunction, Request, Response } from "express";
import { selectAllCaseHistories, selectAllCharacters, selectCharacter, selectCharacterCaseHistories, selectCharacterChallenges, selectCharacterLores } from "../services/charactersServices";


export async function getCharacters(req: Request, res: Response, next: NextFunction) {
  try {
    const characters = await selectAllCharacters()
    res.status(200).json({ characters });
  } catch (error) {
    if (!res.headersSent) next(error);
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
      return;
  } catch (error) {
    if (!res.headersSent) next(error);
  }
}

export async function characterCaseHistories(req: Request, res: Response, next: NextFunction) {
  try {
    const {characterId} = req.params;
    const caseHistories = await selectCharacterCaseHistories(characterId);
    res.status(200).json({ caseHistories });
  } catch (error) {
    if (!res.headersSent) next(error);
  }
}

export async function characterLores(req: Request, res: Response, next: NextFunction) {
  try {
    const {characterId} = req.params;
    const lores = await selectCharacterLores(characterId);
    res.status(200).json({ lores });
  } catch (error) {
    if (!res.headersSent) next(error);
  }
}

export async function characterChallenges(req: Request, res: Response, next: NextFunction) {
  try {
    const {characterId} = req.params;
    const challenges = await selectCharacterChallenges(characterId);
    res.status(200).json({ challenges });
  } catch (error) {
    if (!res.headersSent) next(error);
  }
}

export async function getAllCaseHistories(req: Request, res: Response, next: NextFunction) {
  try {
    const caseHistories = await selectAllCaseHistories();
    res.status(200).json({ caseHistories });
  } catch (error) {
    if (!res.headersSent) next(error);
  }
}