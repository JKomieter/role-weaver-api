import { Index, Pinecone } from '@pinecone-database/pinecone';
import envConfig from './envConfig';
import { logger } from '@sentry/node';

// Define module-level variables to hold the instances
let pineconeClient: Pinecone | null = null;
let pineconeIndex: Index | null = null;

/**
 * Initializes the Pinecone client and index
 * @returns Object containing the Pinecone client and index
 * @throws Error if initialization fails
 */
export async function initializePinecone() {
    try {
        if (!pineconeClient) {
            logger.info('Initializing Pinecone client...');
            pineconeClient = new Pinecone({ apiKey: envConfig.pineconeApiKey });
        }

        if (!pineconeIndex) {
            const indexName = envConfig.pineconeIndexName;
            if (!indexName) {
                throw new Error('Pinecone index name is not defined in environment variables');
            }

            pineconeIndex = await pineconeClient.index(indexName);
            logger.info(`Connected to Pinecone index: ${indexName}`);
        }

        return { pineconeClient, pineconeIndex };
    } catch (error) {
        logger.error('Failed to initialize Pinecone:'+ error);
        throw new Error('Pinecone initialization failed');
    }
}

/**
 * Gets the Pinecone index, initializing if necessary
 * @returns Pinecone index
 */
export async function getPineconeIndex() {
    if (!pineconeIndex) {
        await initializePinecone();
    }
    return pineconeIndex;
}

/**
 * Gets the Pinecone client, initializing if necessary
 * @returns Pinecone client
 */
export async function getPineconeClient() {
    if (!pineconeClient) {
        await initializePinecone();
    }
    return pineconeClient;
}

// Default export for convenience
export default { getPineconeIndex, getPineconeClient, initializePinecone };