import { NextFunction, Request, Response } from "express";
import logger from "../config/logger";
import supabase from "../db/client";
import * as Sentry from "@sentry/node";


async function createChatBoostPack({
    userId,
    purchaseAtMs,
}: {
    userId: string,
    purchaseAtMs: number,
}) {
    try {
        logger.info(`Creating chat boost pack for user ${userId} with purchase at ${purchaseAtMs}`);
        const {data, error} = await supabase.from('boosts')
            .insert({
                fk_user_id: userId,
                purchased_at: new Date(purchaseAtMs),
            })
            .select('id')
            .single();

        if (error) {
            throw error;
        }
        logger.info(`Chat boost pack created for user ${userId} with ID ${data.id}`);
    } catch (error) {
        logger.error(`Error in webhook handler: ${JSON.stringify(error)}`);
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
        await supabase.from('revenuecat_entitlements')
            .upsert({
                fk_user_id: userId,
                product_id: productId,
                purchased_at: new Date(purchaseAtMs),
                expires_at: new Date(expirationAtMs),
            }, { onConflict: 'fk_user_id' });
    } catch (error) {
       logger.error(`Error in createRevenueEntitlement: ${JSON.stringify(error)}`);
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
        logger.error(`Error in activateProStatus: ${JSON.stringify(error)}`);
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
        logger.error(`Error in cancelProStatus: ${JSON.stringify(error)}`);
    }
}

// TODO: send email about webhook event
export default async function revenuecatWebhookHandler(req: Request, res: Response, next: NextFunction) {
    try {
        const { event } = req.body; 
        const {
            product_id,
            app_user_id,
            purchased_at_ms,
            expiration_at_ms,
            type: event_type,
            period_type
        } = event;
        
        logger.info(
            `Received RevenueCat webhook event: ${JSON.stringify(event)}`
        )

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
        logger.error(`Error in webhook handler: ${JSON.stringify(error)}`);
        Sentry.captureException(error);
    }
}