export interface ResultPin {
  id: string;
  pin: string;
  status: string;
  maxUsage: number;
  usageCount: number;
  expiresAt?: string;
  updatedAt?: string;
  session: { id: string; name: string };
  term: { id: string; name: string };
}

export interface GenerateResultPinPayload {
  sessionId: string;
  termId: string;
  expiresAt?: string;
  maxUsage?: number;
  regenerate?: boolean;
}
