export type MessageStatus = 'pending' | 'error' | 'typing' | 'completed' | 'thinking' | 'deleted';

export type Role = 'user' | 'assistant' | 'system';

export interface Message {
    id: string;
    content: string;
    created_at: string;
    fk_thread_id: string;
    fk_user_id: string | null;
    fk_character_id: string | null;
    role: Role;
    token_cost: number | null;
    status: MessageStatus;
    deleted_at?: string | null;
}

export interface Thread {
    id: string;
    created_at: string;
    fk_user_id: string | null;
    fk_character_id: string | null;
    fk_mode_id: string | null;
    title: string | null;
    archived: boolean | null;
    updated_at: string | null;
}

export type Category = 
'lore' | 'relationship' | 'case_history' | 'environment' | 'appearance' | 'style' | 'persona_detail';