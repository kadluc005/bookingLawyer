import {
  BadRequestException,
  Controller,
  Headers,
  HttpCode,
  InternalServerErrorException,
  Post,
  Req,
  type RawBodyRequest,
} from '@nestjs/common';
import { Public } from '@nestjs/authentication';
import type { Request } from 'express';
import Stripe from 'stripe';
import { MembershipsService } from '../services/memberships.service.js';


@Controller('stripe')
export class StripeWebhookController {
  constructor(private readonly membershipsService: MembershipsService) {}

  @Public()
  @Post('webhook')
  @HttpCode(200)
  async receive(
    @Req() req: RawBodyRequest<Request>,
    @Headers('stripe-signature') signature?: string,
  ) {
    const secretKey = process.env.SECRET_KEY;
    const webhookSecret = process.env.STRIPE_WEBHOOK_SECRET;

    if (!secretKey || !webhookSecret) {
      throw new InternalServerErrorException('Configuration Stripe manquante.');
    }

    if (!req.rawBody || !signature) {
      throw new BadRequestException('Signature Stripe manquante.');
    }

    const stripe = new Stripe(secretKey);
    let event: Stripe.Event;

    try {
      event = stripe.webhooks.constructEvent(
        req.rawBody,
        signature,
        webhookSecret,
      );
    } catch {
      throw new BadRequestException('Signature Stripe invalide.');
    }

    if (event.type === 'invoice.paid') {
        const invoice = event.data.object;
        const priceId = process.env.STRIPE_PRICE_ID;

        if (!priceId) {
            throw new InternalServerErrorException('STRIPE_PRICE_ID manquant.');
        }

        const lawyerUserId =
            invoice.parent?.subscription_details?.metadata?.lawyerUserId;

        const line = invoice.lines.data.find((item) => {
            const price = item.pricing?.price_details?.price;
            const linePriceId = typeof price === 'string' ? price : price?.id;

            return (
            linePriceId === priceId &&
            item.parent?.subscription_item_details?.proration === false
            );
        });

        if (lawyerUserId && invoice.id && line && invoice.currency === 'eur') {
            await this.membershipsService.recordStripeInvoice({
            lawyerUserId,
            invoiceId: invoice.id,
            amount: (invoice.amount_paid / 100).toFixed(2),
            startsAt: new Date(line.period.start * 1000),
            endsAt: new Date(line.period.end * 1000),
            });
        }
    }

    return { received: true };
  }
}