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
  openaiKey: string
}

const envConfig: Config = {
  port: Number(process.env.PORT),
  nodeEnv: process.env.NODE_ENV !,
  upstashToken: process.env.UPSTASH_TOKEN!,
  supabaseKey: process.env.SUPABASE_KEY!,
  pineconeApiKey: process.env.PINECONE_API_KEY!,
  pineconeIndexName: process.env.PINECONE_INDEX_NAME!,
  pineconeHost: process.env.PINECONE_HOST!,
  openaiKey: process.env.OPENAI_API_KEY!
};

export default envConfig;
