import { Pinecone } from '@pinecone-database/pinecone';
import envConfig from './envConfig';
import { logger } from '@sentry/node';
import { config } from 'dotenv';
config(); // Load environment variables from .env file

/**
 * Initializes the Pinecone client and index
 * @returns Object containing the Pinecone client and index
 * @throws Error if initialization fails
 */
export async function initializePinecone() {
    try {
        const pineconeClient = new Pinecone({ apiKey: envConfig.pineconeApiKey });

        const indexName = envConfig.pineconeIndexName;

        const pineconeIndex = await pineconeClient.index(indexName);

        return { pineconeClient, pineconeIndex };
    } catch (error) {
        logger.error('Failed to initialize Pinecone:' + error);
        throw new Error('Pinecone initialization failed');
    }
}


// Default export for convenience
export default { initializePinecone };