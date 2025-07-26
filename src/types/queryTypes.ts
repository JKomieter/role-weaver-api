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

/**
 * This represents the data column for a challenge of Rex's 
 * The challenge involves hidden words that the user taps to reveal
 * Taps are limited by `reveal_limit`, and the user must answer a question based on the revealed text.
 */
export interface RedactedDossier {
    dossier_text: {
        id: number;
        text: string;
        redacted: boolean;
    }[],
    question: string;
    answers: string[];
    correct_answer: string;
    reveal_limit: number;
}

/**
 * This represents the data column for a prophecy rebuild challenge.
 * The challenge involves fragments of a prophecy that the user must arrange in the correct order.
 */
export interface ProphecyRebuild {
    fragments: string[];
    question: string;
    correct_order: string[];
}

/**
 * This represents the data column for a system breach challenge.
 * The challenge involves a sequence of logs that the user must analyze to find the correct answer.
 */
export interface SystemBreach {
    log: {
        sequence: string[];
        correct_answer: string;
    },
    hint: string;
}

export interface Challenge {
    id: string;
    type: 'redacted_dossier' | 'prophecy_rebuild' | 'system_breach';
    title: string;
    description: string;
    fk_character_id: string;
    data: RedactedDossier | ProphecyRebuild | SystemBreach;
    order: number;
    created_at: string;
    feedback: {
        success: string,
        failure: string;
    }
    is_pro: boolean;
}

export interface RedactedDossierProgress {
    revealed_word_ids: number[];
    last_input: string;
}

export interface ProphecyRebuildProgress {
    last_input: string[];
    attempts: number;
}

export interface SystemBreachProgress {
    last_input: string;
    attempts: number;
}

export interface UserChallenge {
    id: string;
    fk_user_id: string;
    fk_challenge_id: string;
    data: RedactedDossierProgress | ProphecyRebuildProgress | SystemBreachProgress;
    started_at: string;
    completed_at: string;
}

export interface CaseHistory {
    id: string;
    title: string;
    content: string | null;
    released_at: string;
    fk_character_id: string;
    is_pro: boolean;
}

export interface Lore {
    id: string;
    title: string;
    content: string;
    thumbnail_url: string;
    type: 'text' | 'video';
    fk_character_id: string;
    is_pro: boolean;
    order: number;
    fk_challenge_id: string | null;
    created_at: string;
    duration_in_seconds: number;
}