export interface Message {
    id: string;
    content: string;
    created_at: string;
    fk_session_id: string;
    fk_user_id: string | null;
    sender: 'user' | 'ai';
    token_cost: number | null;
    status: 'pending' | 'sent' | 'error' | 'typing' | 'complete';
}

export interface Session {
    id: string;
    created_at: string;
    fk_user_id: string | null;
    fk_character_id: string | null;
    fk_mode_id: string | null;
    title: string | null;
    archived: boolean | null;
    updated_at: string | null;
}