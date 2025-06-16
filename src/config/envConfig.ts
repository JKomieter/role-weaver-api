import dotenv from 'dotenv';

dotenv.config();

interface Config {
  port: number;
  nodeEnv: string;
  upstashToken: string;
  supabaseKey: string;
  pineconeApiKey: string;
  pineconeIndexName: string;
  pineconeHost: string; 
  geminiApiKey: string
}

const envConfig: Config = {
  port: Number(process.env.PORT) || 4500,
  nodeEnv: process.env.NODE_ENV || 'development',
  upstashToken: process.env.UPSTASH_TOKEN || 'upstask-token-placeholder',
  supabaseKey: process.env.SUPABASE_KEY || 'supabase-key-placeholder',
  pineconeApiKey: process.env.PINECONE_API_KEY || 'pinecone-api-key-placeholder',
  pineconeIndexName: process.env.PINECONE_INDEX_NAME || 'index-name-placeholder',
  pineconeHost: process.env.PINECONE_HOST || 'pinecone-host-placeholder',
  geminiApiKey: process.env.GEMINI_API_KEY || 'gemini-api-key-placeholder'
};

export default envConfig;
