import fastifyJwt from '@fastify/jwt';
import type { FastifyInstance, FastifyReply, FastifyRequest } from 'fastify';
import { config } from '../config.js';

/**
 * JWT auth (Phase 4.8). All /api and /internal routes require
 * `Authorization: Bearer <JWT>` signed with BRIDGE_JWT_SECRET (issued by
 * Directus or a service account). Local development can disable enforcement
 * via BRIDGE_AUTH_DISABLED=true so the §15 validation curls work as written.
 */
export async function registerAuth(app: FastifyInstance): Promise<void> {
  await app.register(fastifyJwt, { secret: config.BRIDGE_JWT_SECRET });

  app.decorate(
    'authenticate',
    async function (request: FastifyRequest, reply: FastifyReply): Promise<void> {
      if (config.BRIDGE_AUTH_DISABLED || config.NODE_ENV === 'test') return;
      try {
        await request.jwtVerify();
      } catch {
        await reply.code(401).send({ error: 'Unauthorized' });
      }
    },
  );
}

declare module 'fastify' {
  interface FastifyInstance {
    authenticate: (request: FastifyRequest, reply: FastifyReply) => Promise<void>;
  }
}
