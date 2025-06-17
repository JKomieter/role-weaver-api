import ai from "../config/ai";
import logger from "../config/logger";
import { initializePinecone } from "../config/pinecone";
import supabase from "../db/client";
import { QueryError } from "../middleware/errorHandler";
import { Character, Conversation, Message } from "../types/queryTypes";
import { getCharacterById } from "./charactersServices";
import { reduceUserFreeTurns } from "./userServices";

/**
 * This function retrieves conversations for a specific user.
 * @param userId - The ID of the user whose conversations are to be fetched
 * @param limit - The maximum number of conversations to fetch
 * @param offset - The starting point for fetching conversations (for pagination)
 * @returns - An array of conversation objects for the user
 * @throws QueryError if there's a database error.
 */
export async function getUserConversations(userId: string, limit: number, offset: number)
: Promise<Array<Conversation & {
    characters: {
        name: string;
        profile_picture_url: string | null;
    }[];
}>> {
    try {
        const { data, error } = await supabase
            .from("conversations")
            .select(`
                id, 
                user_id, 
                title, 
                started_at,
                last_updated_at, 
                character_id, 
                last_message_snippet,
                characters:character_id (
                    name, 
                    profile_picture_url
                )
            `)
            .eq("user_id", userId)
            .order("last_updated_at", { ascending: false }) // Order by last updated time, most recent first
            .range(offset, offset + limit - 1);
        if (error) {
            throw new QueryError("Error fetching user conversations", error);
        }
        return data
    } catch (error) {
        throw error;
    }
}

/**
 * Creates a new conversation record in the database.
 * @param userId The ID of the user creating the conversation.
 * @param characterId The ID of the character involved in the conversation.
 * @returns The ID of the newly created conversation.
 * @throws QueryError if there's a database error.
 */
export async function createConversation(userId: string, characterId: string): Promise<string> {
    try {
        const { data, error } = await supabase
            .from("conversations")
            .insert({
                user_id: userId,
                character_id: characterId,
                // title and last_message_snippet will be null initially, updated later
            })
            .select('id') // Select the ID of the newly inserted row
            .single(); // Expect a single row back

        if (error || !data) {
            console.error("Error creating conversation:", error);
            throw new QueryError("Error creating conversation", error);
        }

        return data.id; // Return the new conversation ID
    } catch (error) {
        // Re-throw if it's already a QueryError, otherwise wrap it
        if (error instanceof QueryError) {
            throw error;
        }
        console.error("Unexpected error in createConversation:", error);
        throw new QueryError("An unexpected error occurred while creating conversation", error instanceof Error ? error : new Error(String(error)));
    }
}

/**
 * Retrieves messages for a given conversation, or creates a new conversation if none is provided.
 * @param conversationId The ID of the conversation to retrieve messages for (optional).
 * @param userId The ID of the user.
 * @param characterId The ID of the character.
 * @returns An object containing the conversation ID and an array of messages.
 * @throws QueryError if there's a database error.
 */
export async function getUserConversationMessages(
    conversationId: string | undefined,
    userId: string,
    characterId: string,
    limit: number = 10,
    offset: number = 0
): Promise< Message[] > {
    let currentConversationId = conversationId;
    let messages: Message[] = [];

    try {
        // If no conversationId is provided,  retrun an empty array
        if (!currentConversationId) {
            console.log("No conversationId provided. Creating a new conversation...");
            // We just return the new ID and an empty message array.
            return messages;
        }

        // If a conversationId IS provided, fetch messages for it
        console.log(`Fetching messages for conversation ID: ${currentConversationId}...`);
        const { data, error } = await supabase
            .from("conversation_messages") // Corrected table name based on schema
            .select("*")
            .range(offset, offset + limit - 1) // Apply pagination
            .eq("conversation_id", currentConversationId)
            .order("timestamp", { ascending: true }); // Order by timestamp for chronological display

        if (error) {
            console.error(`Error fetching messages for conversation ${currentConversationId}:`, error);
            throw new QueryError(`Error fetching messages for conversation ${currentConversationId}`, error);
        }

        messages = data as Message[];
        console.log(`Successfully fetched ${messages.length} messages for conversation ${currentConversationId}.`);

        return messages;

    } catch (error) {
        // Log and re-throw, ensuring all errors are QueryError type for consistency
        if (error instanceof QueryError) {
            throw error;
        }
        console.error("Unexpected error in getOrCreateConversationAndMessages:", error);
        throw new QueryError("An unexpected error occurred while managing conversation and messages", error instanceof Error ? error : new Error(String(error)));
    }
}

/**
 * Retrieves general relevant context from Pinecone based on the character ID and user message (semantic search).
 * This covers lore, detailed persona, and any semantically similar summarized conversation memories.
 * @param characterId - The UUID of the character (Pinecone namespace).
 * @param userMessage - The current user's message, used for semantic search.
 * @returns - An array of relevant context strings from Pinecone.
 */
export async function getRelevantContext(characterId: string, userMessage: string) {
    try {
        const { pineconeIndex } = await initializePinecone();
        const namespace = pineconeIndex.namespace(characterId);
        const results = await namespace.searchRecords({
            query: {
                topK: 5,
                inputs: { text: userMessage },
            },
        });
        const pineconeContext = results.result.hits.map(hit => ({
            text: (hit.fields as { text?: string }).text || '',
        }))
            .filter(Boolean)
            .map(hit => hit.text)

        return pineconeContext;
    } catch (error) {
        throw error;
    }
}

/**
 * Retrieves summarized conversation memories from Pinecone for a specific conversation ID.
 * This is primarily for recalling the full context of a particular past chat session.
 * @param characterId - The UUID of the character (Pinecone namespace).
 * @param conversationId - The UUID of the specific conversation to retrieve summaries for.
 * @param userMessage - (Optional, used for semantic search within filtered results) The current user's message.
 * @returns - An array of relevant summary strings from Pinecone.
 */

export async function getSummariesForConversation(characterId: string, conversationId: string, userMessage: string) {
    try {
        const { pineconeIndex } = await initializePinecone();
        const namespace = pineconeIndex.namespace(characterId);
        const results = await namespace.searchRecords({
            query: {
                topK: 5,
                inputs: { text: userMessage },
                filter: {
                    conversation_id: { "$eq": conversationId },
                    category: { "$eq": 'summary' },
                }
            },
        });
        const pineconeMemory = results.result.hits.map(hit => ({
            text: (hit.fields as { text?: string }).text || '',
        }))
            .filter(Boolean)
            .map(hit => hit.text)

        return pineconeMemory;
    } catch (error) {
        throw error;
    }
}

/**
 * Combines general relevant context and conversation-specific summaries to form the full context for the LLM.
 * @param characterId - The UUID of the character.
 * @param conversationId - The UUID of the current conversation.
 * @param userMessage - The current user's message.
 * @returns - A single string containing all relevant and de-duplicated context.
 */
export async function buildFullCharacterContext(characterId: string, conversationId: string, userMessage: string) {
    try {
        const generalContext = await getRelevantContext(characterId, userMessage);
        const specificSummaries = await getSummariesForConversation(characterId, conversationId, userMessage);

        // Use a Set to automatically handle de-duplication
        const combinedContextSet = new Set<string>();
        generalContext.forEach(chunk => combinedContextSet.add(chunk));
        specificSummaries.forEach(chunk => combinedContextSet.add(chunk));

        // Join the unique chunks with a clear separator for the LLM
        return Array.from(combinedContextSet).join('\n\n---\n\n');
    } catch (error) {
        throw error;
    }
}

/**
 * This function retrieves the chat history for a specific conversation ID from the database.
 * @param conversationId 
 * @returns - A promise that resolves to a string containing the chat history for the specified conversation ID.
 */
export async function getChatHistory(conversationId: string): Promise<string> {
    try {
        const { data, error } = await supabase
            .from("conversation_messages")
            .select('content')
            .filter('conversation_id', 'eq', conversationId)
            .filter('role', 'eq', 'user')
            .limit(10)
            .filter('type', 'eq', 'text')
            .order('created_at', { ascending: true });

        if (error) {
            throw new QueryError("Error fetching chat history", error);
        }
        return data.map(message => message.content).join('\n');
    } catch (error) {
        throw error;
    }
}

/**
 * This function builds a prompt for the AI model based on the character's persona, context, chat history, and user's current message.
 * @param character 
 * @param context 
 * @param chatHistory 
 * @param userMessage 
 * @returns - A string containing the formatted prompt for the AI model.
 */
export function buildPrompt(
    character: Character,
    context: string,
    chatHistory: string,
    userMessage: string
) {
    return `
        ${character.persona_prompt}

        -- CONTEXT & RELEVANT LORE/MEMORY --
        ${context}

        -- CONVERSATION HISTORY --
        ${chatHistory}

        -- USER'S CURRENT MESSAGE --
        ${userMessage}

        -- AI's RESPONSE (Rex Sterling): --
        model:
    `
}

/**
 * This function sends a prompt to the AI model and returns the generated response.
 * @param prompt - The prompt to be sent to the AI model.
 * @returns - A promise that resolves to the AI model's response text or undefined if an error occurs.
 */
export async function askModal(prompt: string): Promise<string> {
    try {
        const response = await ai.models.generateContent({
            model: "gemini-2.0-flash",
            contents: prompt,
        })
        return response.text || '';
    } catch (error) {
        throw error;
    }
}

/**
 * Saves the user's message and the AI model's response to the database.
 * @param userMessage 
 * @param modelResponse 
 * @param conversationId 
 * @param characterId 
 * @param userId 
 * @returns - A promise that resolves to true if the messages were successfully saved, or throws an error if there was an issue.
 */
export async function saveMessages(
    userMessage: string,
    modelResponse: string,
    conversationId: string,
    characterId: string,
    userId: string
) {
    console.log(userId)
    try {
        const { error } = await supabase
            .from("conversation_messages")
            .insert([
                {
                    conversation_id: conversationId,
                    role: "user",
                    content: userMessage,
                    type: "text",
                    user_id: userId,
                },
                {
                    conversation_id: conversationId,
                    role: "model",
                    content: modelResponse,
                    type: "text",
                    character_id: characterId
                }
            ]);

        if (error) {
            console.log("Error saving messages:", error);
            throw new Error(error.message);
        }

        // update the conversation's last updated at and last message snippet
        const { error: updateError } = await supabase
            .from("conversations")
            .update({
                last_updated_at: new Date(),
                last_message_snippet: userMessage.slice(0, 100) // Store first 100 characters of the user's message
            })
            .eq("id", conversationId);

        if (updateError) {
            console.log("Error updating conversation:", updateError);
            throw new Error(updateError.message);
        }
        console.log("Messages saved successfully")
        return true;
    } catch (error) {
        throw error;
    }
}

/**
 * Generates a concise, descriptive title for a conversation based on its messages.
 * This function retrieves the last 6 messages from the conversation, formats them, and sends them to the AI model to generate a title.
 * The generated title is then saved to the conversation in the database.
 * @param conversationId 
 * @returns - A promise that resolves to true if the title was successfully generated and saved, or undefined if there were no messages in the conversation.
 */
export async function generateAndSaveConversationTitle(conversationId: string) {
    try {
        console.log(`Generating title for conversation ID: ${conversationId}...`);
        // check if conversation already has a title
        const { data: existingConversation, error: fetchError } = await supabase
            .from("conversations")
            .select('title')
            .eq("id", conversationId)
            .single();

        if (fetchError) {
            console.error("Error fetching conversation for title generation:", fetchError);
            throw new Error(fetchError.message)
        }
        if (existingConversation && existingConversation.title) {
            // If the conversation already has a title, skip title generation
            console.log("Conversation already has a title, skipping title generation.", existingConversation.title);
            return;
        }
        // Fetch the last 6 messages from the conversation
        const { data, error } = await supabase
            .from("conversation_messages")
            .select('content, role')
            .filter('conversation_id', 'eq', conversationId)
            .order('created_at', { ascending: false }) // Get the most recent message first
            .limit(6);
        console.log(`Fetched ${data?.length} messages for title generation.`);
        if (error) {
            console.log("Error fetching messages for title generation:", error);
            throw new Error(error.message);
        }
        // Ensure we have enough messages to generate a title
        if (data.length !== 6 ) {
            console.log("Not enough messages to generate a title. Skipping title generation.");
            return
        }

        const formattedMessages = data
            .reverse() // Crucial: reverse to get chronological order for LLM
            .map(msg => `${msg.role}: ${msg.content}`)
            .join('\n');

        // Ensure the messages are formatted correctly for the LLM
        const prompt = `
            You are an AI assistant tasked with generating a concise, descriptive title for a conversation.
            The conversation involves Rex Sterling as the model.

            --- CONVERSATION SNIPPET ---
            ${formattedMessages}
            --- END CONVERSATION SNIPPET ---

            Based on the conversation snippet above, provide a very short (5-10 words) and catchy title that accurately reflects the main topic or initial premise.
            DO NOT include character names in the title.
            Example: "Mysterious Package Delivery" or "Investigation into Local Crime Wave".

            TITLE:
        `;
        console.log("Generated prompt for AI model:", prompt);
        // Call the AI model to generate the title
        const title = await askModal(prompt);
        console.log(`Generated title for conversation ${conversationId}:`, title);
        // Save the generated title to the conversation
        if (title) {
            console.info("Generated conversation title:", title.trim());
            const { error: updateError } = await supabase
                .from("conversations")
                .update({
                    title: title.trim() // Save the generated title
                })
                .eq("id", conversationId);

            if (updateError) {
                console.error("Error saving conversation title:", updateError);
                throw new Error(updateError.message);
            }
        }

        return true;
    } catch (error) {
        throw error;
    }
}

/**
 * This function processes a new message in a conversation.
 * It retrieves the character, builds the context from Pinecone, gets the chat history,
 * builds a prompt for the AI model, calls the model to get a response, saves the message and response to the conversation,
 * and generates a conversation title if necessary.
 * @param characterId 
 * @param conversationId 
 * @param message 
 * @param userId 
 * @returns - A promise that resolves to the AI model's response text, or throws an error if there was an issue.
 */
export async function respondToMessage(
    characterId: string,
    conversationId: string,
    message: string,
    userId: string
) {
    try {
        // get character
        const character = await getCharacterById(characterId);

        // get context from Pinecone
        const context = await buildFullCharacterContext(characterId, conversationId, message);
        // get chat history
        const chatHistory = await getChatHistory(conversationId);
        // build prompt
        const prompt = buildPrompt(character, context, chatHistory, message);
        // call the AI model
        const responseText = await askModal(prompt);
        // save message to conversation
        await saveMessages(message, responseText, conversationId, characterId, userId, );
        // check to generate conversation title
        await generateAndSaveConversationTitle(conversationId);
        // decrement user's free turns
        await reduceUserFreeTurns(userId);
        
        return responseText;
    } catch (error) {
        throw error;
    }
}