/**
 * Express-related type definitions and extensions
 */

import { Request } from 'express';
import session from 'express-session';
import { SessionData } from './user.types.js';

export interface RequestWithSession extends Request {
  session: session.Session & Partial<SessionData>;
  query: any;
  body: any;
}
