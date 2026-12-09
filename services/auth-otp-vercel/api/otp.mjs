import {getFirebaseAdmin} from '../lib/firebase-admin.mjs';
import {createAuthOtpHandler} from '../lib/service.mjs';

let cachedHandler;

function getHandler() {
  if (cachedHandler) return cachedHandler;
  const {db, auth} = getFirebaseAdmin();
  cachedHandler = createAuthOtpHandler({
    db,
    auth,
    emulatorMode: false,
  });
  return cachedHandler;
}

function adaptRequest(req) {
  const action = Array.isArray(req.query?.action)
    ? req.query.action[0]
    : (req.query?.action ?? '');
  const cleanAction = String(action).replace(/[^a-z-]/g, '');
  return {
    method: req.method,
    path: `/v5/auth/otp/${cleanAction}`,
    body: req.body,
    rawBody: req.rawBody,
    get(headerName) {
      const val = req.headers?.[String(headerName).toLowerCase()];
      return Array.isArray(val) ? val[0] : val;
    },
  };
}

function adaptResponse(res) {
  return {
    get headersSent() {
      return res.headersSent;
    },
    status(code) {
      res.status(code);
      return this;
    },
    set(key, value) {
      res.setHeader(key, value);
      return this;
    },
    send(payload) {
      res.send(payload);
    },
  };
}

export default async function handler(req, res) {
  try {
    const otpHandler = getHandler();
    await otpHandler(adaptRequest(req), adaptResponse(res));
  } catch (error) {
    if (res.headersSent) return;
    res.setHeader('Content-Type', 'application/json; charset=utf-8');
    res.setHeader('Cache-Control', 'private, no-store');
    res.status(typeof error?.status === 'number' ? error.status : 503).send(
      JSON.stringify({code: error?.code ?? 'auth-service-unavailable'}),
    );
  }
}
