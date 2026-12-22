<p align="center">
  <a href="http://nestjs.com/" target="blank"><img src="https://nestjs.com/img/logo-small.svg" width="120" alt="Nest Logo" /></a>
</p>

[circleci-image]: https://img.shields.io/circleci/build/github/nestjs/nest/master?token=abc123def456
[circleci-url]: https://circleci.com/gh/nestjs/nest

  <p align="center">A progressive <a href="http://nodejs.org" target="_blank">Node.js</a> framework for building efficient and scalable server-side applications.</p>
    <p align="center">
<a href="https://www.npmjs.com/~nestjscore" target="_blank"><img src="https://img.shields.io/npm/v/@nestjs/core.svg" alt="NPM Version" /></a>
<a href="https://www.npmjs.com/~nestjscore" target="_blank"><img src="https://img.shields.io/npm/l/@nestjs/core.svg" alt="Package License" /></a>
<a href="https://www.npmjs.com/~nestjscore" target="_blank"><img src="https://img.shields.io/npm/dm/@nestjs/common.svg" alt="NPM Downloads" /></a>
<a href="https://circleci.com/gh/nestjs/nest" target="_blank"><img src="https://img.shields.io/circleci/build/github/nestjs/nest/master" alt="CircleCI" /></a>
<a href="https://discord.gg/G7Qnnhy" target="_blank"><img src="https://img.shields.io/badge/discord-online-brightgreen.svg" alt="Discord"/></a>
<a href="https://opencollective.com/nest#backer" target="_blank"><img src="https://opencollective.com/nest/backers/badge.svg" alt="Backers on Open Collective" /></a>
<a href="https://opencollective.com/nest#sponsor" target="_blank"><img src="https://opencollective.com/nest/sponsors/badge.svg" alt="Sponsors on Open Collective" /></a>
  <a href="https://paypal.me/kamilmysliwiec" target="_blank"><img src="https://img.shields.io/badge/Donate-PayPal-ff3f59.svg" alt="Donate us"/></a>
    <a href="https://opencollective.com/nest#sponsor"  target="_blank"><img src="https://img.shields.io/badge/Support%20us-Open%20Collective-41B883.svg" alt="Support us"></a>
  <a href="https://twitter.com/nestframework" target="_blank"><img src="https://img.shields.io/twitter/follow/nestframework.svg?style=social&label=Follow" alt="Follow us on Twitter"></a>
</p>
  <!--[![Backers on Open Collective](https://opencollective.com/nest/backers/badge.svg)](https://opencollective.com/nest#backer)
  [![Sponsors on Open Collective](https://opencollective.com/nest/sponsors/badge.svg)](https://opencollective.com/nest#sponsor)-->

## Description

[Nest](https://github.com/nestjs/nest) framework TypeScript starter repository.

## Project setup

```bash
$ npm install
```

## Database

The application uses PostgreSQL with Drizzle ORM. Copy `.env.example` to `.env`
and set `DATABASE_URL` to your PostgreSQL connection string and `JWT_SECRET` to
at least 32 bytes of random data before starting the application or
generating/running migrations.

```bash
npm run db:generate
npm run db:migrate
```

Generated migrations are stored in `drizzle/`. Do not commit credentials from
`.env`.

## API and authentication

The API uses NestJS authentication with short-lived JWT bearer tokens. Copy
`.env.example` to `.env`; `JWT_SECRET` must contain at least 32 random bytes.
Sign-in returns an access token that expires after 15 minutes. Refresh tokens
are disabled for now, so the client must sign in again after expiry.

Routes:

| Method | Route | Access |
|---|---|---|
| `POST` | `/auth/register/lawyer` | Public |
| `POST` | `/auth/register/client` | Public |
| `POST` | `/auth/token` | Public; returns a JWT |
| `GET` | `/auth/me` | Authenticated account |
| `GET` | `/lawyers` | Client |
| `GET`, `PATCH` | `/lawyers/me` | Lawyer |
| `POST` | `/lawyers/:lawyerId/contact` | Client; records the click and returns the selected contact |
| `POST` | `/memberships` | Lawyer; creates a €100 pending annual membership |
| `GET`, `PATCH` | `/clients/me` | Client |
| `GET` | `/admin/clients` | Admin |
| `PATCH` | `/admin/lawyers/:lawyerId/review` | Admin |
| `GET` | `/admin/lawyers/:lawyerId/contact-events` | Admin |
| `GET` | `/admin/audit/:entityType/:entityId` | Admin |

Request bodies and query parameters are validated globally. Authentication and
authorization are required by default; the registration and token routes are
explicitly public. New accounts are active immediately; email verification has
not been implemented. Admin accounts must currently be provisioned directly in
the database.

CV upload/extraction endpoints are not exposed yet because private file storage
and a CV parser are not implemented. Payment status is also not changeable
through the API; it must later be connected to a trusted payment provider.

Business logic remains in the services under `src/services/`; controllers under
`src/controllers/` validate the request, use the authenticated user's identity
and delegate to those services. The role policy and JWT provider are under
`src/authorization/` and `src/auth/`.

## Compile and run the project

```bash
# development
$ npm run start

# watch mode
$ npm run start:dev

# production mode
$ npm run start:prod
```

## Run tests

```bash
# unit tests
$ npm run test

# e2e tests
$ npm run test:e2e

# test coverage
$ npm run test:cov
```

## Deployment

When you're ready to deploy your NestJS application to production, there are some key steps you can take to ensure it runs as efficiently as possible. Check out the [deployment documentation](https://docs.nestjs.com/deployment) for more information.

If you are looking for a cloud-based platform to deploy your NestJS application, check out [Mau](https://mau.nestjs.com), our official platform for deploying NestJS applications on AWS. Mau makes deployment straightforward and fast, requiring just a few simple steps:

```bash
$ npm install -g @nestjs/mau
$ mau deploy
```

With Mau, you can deploy your application in just a few clicks, allowing you to focus on building features rather than managing infrastructure.

## Observability

In production applications, observability is essential for understanding how your system behaves, detecting issues early, and maintaining reliable performance.

[NestJS Observe](https://observe.nestjs.com) automatically instruments your NestJS application, giving you deep visibility into your system with minimal setup:

- **Distributed tracing:** Follow requests across services and understand how they flow through your system.
- **Waterfall analysis:** Visualize request execution and identify slow operations, bottlenecks, and unexpected delays.
- **Performance analysis:** Analyze application performance in real time and quickly pinpoint areas that need optimization.
- **Metrics:** Track key application and infrastructure metrics to understand system health and performance trends.
- **Logging:** Centralize and correlate logs with traces and other telemetry to make debugging easier.
- **Error tracking:** Detect errors quickly and investigate their root causes with the surrounding context.
- **SLA monitoring:** Track service-level objectives and identify when your application is approaching or exceeding defined thresholds.
- **Alarms and alerts:** Set up alerts for critical errors, performance degradation, SLA violations, and other anomalies so your team can react quickly.

To add it to this project, run this and approve the code it prints at [observe.nestjs.com/link](https://observe.nestjs.com/link) - signing up for free if you have no account:

```bash
$ npx @nestjs/observe link
```

It installs `@nestjs/observe`, wires it into `AppModule` and `main.ts`, and writes the app key and secret into `.env`, which every `nest start` script (`start`, `start:dev`, `start:debug`) then loads. In production, set `OBSERVE_APP_KEY` and `OBSERVE_APP_SECRET` in the environment instead.

Or do it by hand:

```bash
$ npm install @nestjs/observe
```

Then follow the [setup guide](https://docs.nestjs.com/observability/sdk) - it takes a single import and an app key.

The free plan needs no payment details and covers 300,000 events a month. You can also browse the [live demo](https://www.observe-demo.nestjs.com/dashboard) first - the whole dashboard over a busy service's data, with nothing to install.

## Resources

Check out a few resources that may come in handy when working with NestJS:

- Visit the [NestJS Documentation](https://docs.nestjs.com) to learn more about the framework.
- For questions and support, please visit our [Discord channel](https://discord.gg/G7Qnnhy).
- To dive deeper and get more hands-on experience, check out our official video [courses](https://courses.nestjs.com/).
- Deploy your application to AWS with the help of [NestJS Mau](https://mau.nestjs.com) in just a few clicks.
- Auto-instrument your application with [NestJS Observe](https://observe.nestjs.com). Distributed tracing, metrics, and logging made easy. Error tracking and performance monitoring for your NestJS applications.
- Visualize your application graph and interact with the NestJS application in real-time using [NestJS Devtools](https://devtools.nestjs.com).
- Need help with your project (part-time to full-time)? Check out our official [enterprise support](https://enterprise.nestjs.com).
- To stay in the loop and get updates, follow us on [X](https://x.com/nestframework) and [LinkedIn](https://linkedin.com/company/nestjs).
- Looking for a job, or have a job to offer? Check out our official [Jobs board](https://jobs.nestjs.com).

## Support

Nest is an MIT-licensed open source project. It can grow thanks to the sponsors and support by the amazing backers. If you'd like to join them, please [read more here](https://docs.nestjs.com/support).

## Stay in touch

- Author - [Kamil Myśliwiec](https://twitter.com/kammysliwiec)
- Website - [https://nestjs.com](https://nestjs.com/)
- Twitter - [@nestframework](https://twitter.com/nestframework)

## License

Nest is [MIT licensed](https://github.com/nestjs/nest/blob/master/LICENSE).
## Cotisation annuelle avec CoinPayments

Dans le répertoire du serveur, appliquer la migration avec `npm run db:migrate`.
Configurer `COINPAYMENTS_CLIENT_ID` et `COINPAYMENTS_CLIENT_SECRET` pour une intégration de l’instance A autorisée à créer et lire les factures. Définir `FRONTEND_URL` sur l’origine publique de l’interface puis redémarrer le serveur.

La cotisation de 100 EUR est ponctuelle. Toutes les 30 secondes, le serveur vérifie les factures en attente via l’API v2. Seul le statut `completed` avec références, montant et devise concordants active la cotisation. Une annulation dans le navigateur ne clôture pas la facture. Pour abandonner une facture encore ouverte, l’annuler dans le tableau de bord marchand.

Avant mise en production, tester un paiement complet et une expiration avec le compte marchand. Désactiver le virement simulé qui permet encore l’activation sans encaissement.

## PayPal

Créer une application Sandbox sur https://developer.paypal.com/dashboard/applications/sandbox et renseigner `PAYPAL_CLIENT_ID`, `PAYPAL_CLIENT_SECRET` et `PAYPAL_ENV=sandbox` dans le fichier `.env` du serveur. Redémarrer NestJS. Utiliser un compte acheteur Sandbox distinct du marchand. Les tests Sandbox activent la cotisation dans la base locale. Garder cette base séparée de la production.

Le serveur vérifie les commandes toutes les 30 secondes et capture uniquement celles approuvées pour le montant attendu. Le retour du navigateur ne valide aucun paiement. Une commande non approuvée peut être abandonnée depuis la page de cotisation. En production, utiliser une base distincte, une origine HTTPS, les identifiants Live et `PAYPAL_ENV=live`.
