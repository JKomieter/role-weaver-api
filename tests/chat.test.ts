import { Request, Response, NextFunction } from 'express';
import { chat } from '../src/controllers/chatController';
import { createConversation } from "../src/services/conversationsServices";
import { getUserCurrentFreeTurns } from "../src/services/userServices";
import { getCharacterById } from "../src/services/charactersServices";
import {
    askModal,
    buildFullCharacterContext,
    buildPrompt,
    generateAndSaveConversationTitle,
    getChatHistory,
    saveMessages
} from "../src/services/chatServices";

// Mock all dependencies
jest.mock('../src/services/conversationsServices');
jest.mock('../src/services/userServices');
jest.mock('../src/services/charactersServices');
jest.mock('../src/services/chatServices');

describe('Chat Controller', () => {
    let req: Partial<Request>;
    let res: Partial<Response>;
    let next: NextFunction;

    beforeEach(() => {
        // Reset mocks
        jest.clearAllMocks();

        // Setup request and response objects
        req = {
            params: {},
            query: {},
            body: {}
        };

        res = {
            locals: { userId: 'user123' },
            status: jest.fn().mockReturnThis(),
            json: jest.fn()
        };

        next = jest.fn();
    });

    test('should return 403 when user has no free turns left', async () => {
        // Setup
        req.params = { conversationId: 'conv123' };
        req.query = { characterId: 'char123' };
        req.body = { message: 'Hello character!' };

        // Mock user has 0 turns left
        (getUserCurrentFreeTurns as jest.Mock).mockResolvedValue(0);

        // Execute
        await chat(req as Request, res as Response, next);

        // Assert
        expect(res.status).toHaveBeenCalledWith(403);
        expect(res.json).toHaveBeenCalledWith({
            success: false,
            message: "You have used all your free turns for today."
        });
        expect(createConversation).not.toHaveBeenCalled(); // Should not proceed further
    });

    test('should create new conversation when conversationId is undefined', async () => {
        // Setup
        req.params = { conversationId: 'undefined' };
        req.query = { characterId: 'char123' };
        req.body = { message: 'Hello character!' };

        // Mock services
        (getUserCurrentFreeTurns as jest.Mock).mockResolvedValue(5);
        (createConversation as jest.Mock).mockResolvedValue('new-conv-123');
        (getCharacterById as jest.Mock).mockResolvedValue({ id: 'char123', name: 'Test Character' });
        (buildFullCharacterContext as jest.Mock).mockResolvedValue('context data');
        (getChatHistory as jest.Mock).mockResolvedValue([]);
        (buildPrompt as jest.Mock).mockReturnValue('full prompt');
        (askModal as jest.Mock).mockResolvedValue('AI response');

        // Execute
        await chat(req as Request, res as Response, next);

        // Assert
        expect(createConversation).toHaveBeenCalledWith('user123', 'char123');
        expect(saveMessages).toHaveBeenCalledWith(
            'Hello character!', 'AI response', 'new-conv-123', 'user123', 'char123'
        );
        expect(res.status).toHaveBeenCalledWith(200);
        expect(res.json).toHaveBeenCalledWith({
            success: true,
            conversationId: 'new-conv-123',
            message: 'AI response',
            characterId: 'char123',
        });
    });

    test('should use existing conversation when conversationId is provided', async () => {
        // Setup
        req.params = { conversationId: 'existing-conv-123' };
        req.query = { characterId: 'char123' };
        req.body = { message: 'Hello character!' };

        // Mock services
        (getUserCurrentFreeTurns as jest.Mock).mockResolvedValue(5);
        (getCharacterById as jest.Mock).mockResolvedValue({ id: 'char123', name: 'Test Character' });
        (buildFullCharacterContext as jest.Mock).mockResolvedValue('context data');
        (getChatHistory as jest.Mock).mockResolvedValue([]);
        (buildPrompt as jest.Mock).mockReturnValue('full prompt');
        (askModal as jest.Mock).mockResolvedValue('AI response');

        // Execute
        await chat(req as Request, res as Response, next);

        // Assert
        expect(createConversation).not.toHaveBeenCalled(); // Should not create new conversation
        expect(saveMessages).toHaveBeenCalledWith(
            'Hello character!', 'AI response', 'existing-conv-123', 'user123', 'char123'
        );
        expect(res.status).toHaveBeenCalledWith(200);
        expect(res.json).toHaveBeenCalledWith({
            success: true,
            conversationId: 'existing-conv-123',
            message: 'AI response',
            characterId: 'char123',
        });
    });

    test('should handle errors properly', async () => {
        // Setup
        req.params = { conversationId: 'conv123' };
        req.query = { characterId: 'char123' };
        req.body = { message: 'Hello character!' };

        const testError = new Error('Test error');
        (getUserCurrentFreeTurns as jest.Mock).mockRejectedValue(testError);

        // Execute
        await chat(req as Request, res as Response, next);

        // Assert
        expect(next).toHaveBeenCalledWith(testError);
    });
});