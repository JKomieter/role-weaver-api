import { NextFunction, Request, Response } from "express";
import logger from "../config/logger";
import supabase from "../db/client";


async function createChatBoostPack({
    userId,
    purchaseAtMs,
}: {
    userId: string,
    purchaseAtMs: number,
}) {
    try {
        await supabase.from('boosts')
            .insert({
                fk_user_id: userId,
                purchased_at: new Date(purchaseAtMs),
            })

    } catch (error) {
        throw error;
    }
}

async function createRevenueEntitlement({
    userId,
    productId,
    purchaseAtMs,
    expirationAtMs,
}: {
    userId: string,
    productId: string,
    purchaseAtMs: number,
    expirationAtMs: number,
}) {
    try {
        await supabase.from('revenue_entitlements')
            .insert({
                fk_user_id: userId,
                product_id: productId,
                purchased_at: new Date(purchaseAtMs),
                expires_at: new Date(expirationAtMs),
            });
    } catch (error) {
        throw error;
    }
}

async function activateProStatus({
    userId,
    expirationAtMs,
}: {
    userId: string,
    expirationAtMs: number,
}) {
    try {
        await supabase.from('profiles')
            .update({
                pro_expires_at: new Date(expirationAtMs),
            })
            .eq('id', userId);
    } catch (error) {
        throw error;
    }
}

async function cancelProStatus({
    userId,
}: {
    userId: string,
}) {
    try {
        await supabase.from('profiles')
            .update({
                pro_expires_at: null,
            })
            .eq('id', userId);
    } catch (error) {
        throw error;
    }
}

// TODO: send email about webhook event
export default async function revenuecatWebhookHandler(req: Request, res: Response, next: NextFunction) {
    try {
        const event = req.body;
        const {
            product_id,
            app_user_id,
            purchased_at_ms,
            expiration_at_ms,
            type: event_type,
            period_type
        } = event;
        
        logger.info("Received RevenueCat webhook event:", {
            event_type,
            app_user_id,
            product_id,
            purchased_at_ms,
            expiration_at_ms,
            period_type
        });

        switch (event_type) {
            case "INITIAL_PURCHASE":
                await activateProStatus({
                    userId: app_user_id,
                    expirationAtMs: expiration_at_ms,
                });
                await createRevenueEntitlement({
                    userId: app_user_id,
                    productId: product_id,
                    purchaseAtMs: purchased_at_ms,
                    expirationAtMs: expiration_at_ms,
                })
                
                break;
            case "RENEWAL":
                await activateProStatus({
                    userId: app_user_id,
                    expirationAtMs: expiration_at_ms,
                });
                await createRevenueEntitlement({
                    userId: app_user_id,
                    productId: product_id,
                    purchaseAtMs: purchased_at_ms,
                    expirationAtMs: expiration_at_ms,
                })
                break;
            case "NON_RENEWING_PURCHASE":
                await activateProStatus({
                    userId: app_user_id,
                    expirationAtMs: expiration_at_ms,
                });
                await createChatBoostPack({
                    userId: app_user_id,
                    purchaseAtMs: purchased_at_ms,
                });
                break;
            case "CANCELLATION":
                await cancelProStatus({
                    userId: app_user_id,
                });
                
                break;
            case "EXPIRATION":
                // if it's a pro subscription, cancel it
                if (period_type === "NORMAL") {
                    await cancelProStatus({
                        userId: app_user_id,
                    });
                }
                break;
            case "TRANSFER":
                await activateProStatus({
                    userId: app_user_id,
                    expirationAtMs: expiration_at_ms,
                });
                await createRevenueEntitlement({
                    userId: app_user_id,
                    productId: product_id,
                    purchaseAtMs: purchased_at_ms,
                    expirationAtMs: expiration_at_ms,
                })
                break;
            default:
                break;
        }

    } catch (error) {
        logger.error("Error in webhook handler:", error);
    }
}