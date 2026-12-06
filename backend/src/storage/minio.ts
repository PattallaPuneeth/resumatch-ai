import { checkS3Health } from './s3.js';

export { checkS3Health };

// Health probe for object storage. The `minio` npm package was removed (it was unused and carried
// open stream-json advisories); all storage access goes through the S3 client in ./s3.ts.
export async function checkMinioHealth(): Promise<{ status: 'healthy' | 'unhealthy'; latencyMs: number; error?: string }> {
  return checkS3Health();
}
