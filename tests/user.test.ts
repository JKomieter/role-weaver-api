import { Request, Response, NextFunction } from "express";
import { getCharacters } from "../src/controllers/charactersController";
import * as userServices from "../src/services/userServices";
import * as charactersServices from "../src/services/charactersServices";

const userId = "385605ff-9dde-4516-99c2-10d5f5dba27c";

// Mock the dependencies
jest.mock("../src/services/userServices");
jest.mock("../src/services/charactersServices");

describe('Character Controller Tests', () => {
    let req: Partial<Request>;
    let res: Partial<Response>;
    let next: jest.Mock;

    beforeEach(() => {
        req = {};
        res = {
            locals: { userId },
            status: jest.fn().mockReturnThis(),
            json: jest.fn()
        } as unknown as Response;
        next = jest.fn();
    });

    afterEach(() => {
        jest.clearAllMocks();
    });

    it("should get standard user's characters", async () => {
        // Setup mocks
        (userServices.isPremiumUser as jest.Mock).mockResolvedValue(false);
        (charactersServices.getCharactersBasedOnSubscription as jest.Mock).mockResolvedValue([{ id: 1, name: 'Standard Character' }]);

        await getCharacters(req as Request, res as Response, next as NextFunction);

        expect(userServices.isPremiumUser).toHaveBeenCalledWith(userId);
        expect(charactersServices.getCharactersBasedOnSubscription).toHaveBeenCalledWith(false);
        expect(res.status).toHaveBeenCalledWith(200);
        expect(res.json).toHaveBeenCalledWith({
            success: true,
            data: expect.arrayContaining([expect.objectContaining({ name: 'Standard Character' })])
        });
    });

    it("should get premium user's characters", async () => {
        // Setup mocks
        (userServices.isPremiumUser as jest.Mock).mockResolvedValue(true);
        (charactersServices.getCharactersBasedOnSubscription as jest.Mock).mockResolvedValue([{ id: 1, name: 'Premium Character' }]);

        await getCharacters(req as Request, res as Response, next as NextFunction);

        expect(userServices.isPremiumUser).toHaveBeenCalledWith(userId);
        expect(charactersServices.getCharactersBasedOnSubscription).toHaveBeenCalledWith(true);
        expect(res.status).toHaveBeenCalledWith(200);
        expect(res.json).toHaveBeenCalledWith({
            success: true,
            data: expect.arrayContaining([expect.objectContaining({ name: 'Premium Character' })])
        });
    });

    it("should handle errors correctly", async () => {
        const error = new Error("Test error");
        (userServices.isPremiumUser as jest.Mock).mockRejectedValue(error);

        await getCharacters(req as Request, res as Response, next as NextFunction);

        expect(next).toHaveBeenCalledWith(error);
    });
});