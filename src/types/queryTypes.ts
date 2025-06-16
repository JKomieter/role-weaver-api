

export interface Character {
    id: string,
    created_at: Date | string,
    name: string,
    description: string,
    persona_prompt: string,
    is_premium: boolean,
    user_id: string | null,
    profile_picture_url: string
}

export interface Conversation {
    id: string,
    user_id: string,
    started_at: Date | string,
    title: string,
    last_updated_at: Date | string,
    character_id: string | null,
    last_message_snippet: string | null,
}

export interface Message {
    id: string,
    conversation_id: string | null,
    user_id: string | null,
    character_id: string | null,
    content: string | null,
    created_at: Date | string,
    role: "user" | "model",
    type: "text" | "image" | "video",
    timestamp: Date | string,
    metadata: Record<string, any> | null
}