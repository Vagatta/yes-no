import { Redis } from '@upstash/redis'

// Preserve the exact stored bytes for the room's atomic compare-and-set.
export const redis = Redis.fromEnv({
  automaticDeserialization: false,
  enableAutoPipelining: false,
  responseEncoding: false,
  retry: false,
  signal: () => AbortSignal.timeout(3500)
})
