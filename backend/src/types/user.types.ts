/**
 * User-related type definitions
 */

export interface User {
  id: string;
  name: string;
}

export interface SessionData {
  user?: User;
}
