import { config } from 'zod';

// Load before constructing shared schemas. Web CSP does not allow eval.
config({ jitless: true });
