import { startGateway } from './gateway.mjs';

const webPort = Number(process.argv[2] ?? 7415);
if (!Number.isInteger(webPort) || webPort < 1024 || webPort > 65535) {
  throw new Error('Provide the loopback preview port');
}
await startGateway({ webPort });
console.log('Afterglow media gateway listening on 127.0.0.1:7416');
