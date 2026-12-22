import {
  Body,
  ConflictException,
  Controller,
  Get,
  Param,
  ParseUUIDPipe,
  Patch,
  Post,
  Query,
} from '@nestjs/common';
import { Can } from '@nestjs/authorization';
import { CurrentUser } from '@nestjs/authentication';
import { ContactEventsService } from '../services/contact-events.service.js';
import { LawyersService } from '../services/lawyers.service.js';
import { MembershipsService } from '../services/memberships.service.js';
import type { AuthenticatedUser } from '../services/users.service.js';
import {
  ContactClickDto,
  LawyerDirectoryQueryDto,
  PaginationQueryDto,
  PaymentMethodDto,
  UpdateLawyerProfileDto,
} from './controllers.dto.js';
import { RolePolicy } from '../authorization/role.policy.js';
import Stripe from 'stripe';

@Controller('lawyers')
export class LawyerDirectoryController {
  constructor(private readonly lawyersService: LawyersService) {}

  @Get()
  @Can(RolePolicy, 'viewLawyerDirectory')
  findVisibleDirectory(@Query() query: LawyerDirectoryQueryDto) {
    return this.lawyersService.findVisibleDirectory(query);
  }
}

@Controller('lawyers/me')
@Can(RolePolicy, 'lawyer')
export class LawyerProfileController {
  constructor(
    private readonly lawyersService: LawyersService,
    private readonly contactEventsService: ContactEventsService,
  ) {}

  @Get()
  findMyProfile(@CurrentUser() user: AuthenticatedUser) {
    return this.lawyersService.findProfile(user.id);
  }

  @Post('submit')
  submitMyProfile(
    @CurrentUser() user: AuthenticatedUser,
    @Body() changes: UpdateLawyerProfileDto,
  ) {
    return this.lawyersService.submitProfile(user.id, changes);
  }

  @Get('contacts')
  findMyContacts(
    @CurrentUser() user: AuthenticatedUser,
    @Query() query: PaginationQueryDto,
  ) {
    return this.contactEventsService.findClientsForLawyer(
      user.id,
      query.limit,
      query.offset,
    );
  }

  @Patch()
  updateMyProfile(
    @CurrentUser() user: AuthenticatedUser,
    @Body() changes: UpdateLawyerProfileDto,
  ) {
    return this.lawyersService.updateProfile(user.id, changes);
  }
}

@Controller('lawyers')
@Can(RolePolicy, 'client')
export class LawyerContactController {
  constructor(
    private readonly lawyersService: LawyersService,
    private readonly contactEventsService: ContactEventsService,
  ) {}

  @Post(':lawyerId/contact')
  async contact(
    @CurrentUser() user: AuthenticatedUser,
    @Param('lawyerId', ParseUUIDPipe) lawyerUserId: string,
    @Body() body: ContactClickDto,
  ) {
    const target =
      await this.lawyersService.findVisibleContactTarget(lawyerUserId);
    await this.contactEventsService.recordClick({
      clientUserId: user.id,
      lawyerUserId,
      channel: body.channel,
    });

    return {
      channel: body.channel,
      value: body.channel === 'email' ? target.email : target.phone,
    };
  }
}

@Controller('memberships')
@Can(RolePolicy, 'lawyer')
export class MembershipsController {
  constructor(private readonly membershipsService: MembershipsService) {}

  @Get()
  findMyMembership(@CurrentUser() user: AuthenticatedUser) {
    return this.membershipsService.findLatestForLawyer(user.id);
  }

  @Post()
  createAnnualMembership(
    @CurrentUser() user: AuthenticatedUser,
    @Body() body: PaymentMethodDto,
  ) {
    return this.membershipsService.createAnnualMembership({
      lawyerUserId: user.id,
      method: body.method,
    });
  }

  @Post('paypal/:membershipId/cancel')
  cancelPayPal(@CurrentUser() user: AuthenticatedUser, @Param('membershipId', ParseUUIDPipe) id: string) {
    return this.membershipsService.cancelPayPal(user.id, id);
  }

  @Post('checkout')
  async startCheckout(@CurrentUser() user: AuthenticatedUser) {
    const current = await this.membershipsService.findLatestForLawyer(user.id);
    if (current?.status === 'pending_payment' || current?.status === 'active') {
      throw new ConflictException('Cotisation déjà active ou paiement en attente.');
    }
    
    const secretKey = process.env.SECRET_KEY;
    const priceId = process.env.STRIPE_PRICE_ID;
    const frontendOrigin = process.env.FRONTEND_URL;

    if(!secretKey || !priceId || !frontendOrigin){
      throw new Error("Configuration Stripe manquante. Veuillez vérifier les variables d'environnement.");
    }

    const stripe = new Stripe(secretKey);
    const session = await stripe.checkout.sessions.create({
      mode: 'subscription',
      customer_email: user.email,
      line_items: [{price: priceId, quantity: 1}],
      subscription_data: {
        metadata: { lawyerUserId: user.id },
      },
      success_url: `${frontendOrigin}/cotisation?checkout=success`,
      cancel_url: `${frontendOrigin}/cotisation?checkout=cancelled`,
    });

    return { url: session.url };
  }
}
