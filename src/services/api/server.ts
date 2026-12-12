import { serve } from '@hono/node-server';
import app from './index.ts';

const port = Number(process.env.PORT ?? 8787);
serve({ fetch: app.fetch, port, hostname: process.env.HOST ?? '127.0.0.1' });
