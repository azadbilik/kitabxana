import { createHash, createHmac } from 'node:crypto';

export interface R2Config {
  /** e.g. https://<account>.r2.cloudflarestorage.com */
  endpoint: string;
  bucket: string;
  accessKeyId: string;
  secretAccessKey: string;
}

/** The bucket's settings, or null when it is not set up (validateEnv refuses a half-filled set) */
export function r2Config(get: (name: string) => string | undefined): R2Config | null {
  const bucket = get('SCANS_R2_BUCKET');
  const accessKeyId = get('R2_ACCESS_KEY_ID');
  const secretAccessKey = get('R2_SECRET_ACCESS_KEY');
  const account = get('R2_ACCOUNT_ID');
  const endpoint = get('R2_ENDPOINT') || (account ? `https://${account}.r2.cloudflarestorage.com` : '');
  if (!bucket || !accessKeyId || !secretAccessKey || !endpoint) return null;
  return { endpoint: endpoint.replace(/\/+$/, ''), bucket, accessKeyId, secretAccessKey };
}

const sha256 = (s: string) => createHash('sha256').update(s).digest('hex');
const hmac = (key: string | Buffer, s: string) => createHmac('sha256', key).update(s).digest();

/**
 * Reads one object of the bucket. The S3 signature (AWS Signature Version 4, region "auto") is
 * written out here because a plain GET is all the API needs. Object names are ours
 * (`<key>.pdf`, `index.json`): nothing in them needs escaping.
 */
export async function r2Get(config: R2Config, name: string, signal?: AbortSignal): Promise<Response> {
  if (!/^[A-Za-z0-9._-]+$/.test(name)) throw new Error(`Bad object name: ${name}`);
  const url = new URL(`${config.endpoint}/${config.bucket}/${name}`);
  const date = new Date().toISOString().replace(/[-:]|\.\d{3}/g, '');
  const day = date.slice(0, 8);
  const scope = `${day}/auto/s3/aws4_request`;
  const payload = 'UNSIGNED-PAYLOAD';
  const signed = 'host;x-amz-content-sha256;x-amz-date';
  const request = [
    'GET',
    url.pathname,
    '',
    `host:${url.host}`,
    `x-amz-content-sha256:${payload}`,
    `x-amz-date:${date}`,
    '',
    signed,
    payload,
  ].join('\n');
  const toSign = ['AWS4-HMAC-SHA256', date, scope, sha256(request)].join('\n');
  const key = [day, 'auto', 's3', 'aws4_request'].reduce<string | Buffer>(hmac, `AWS4${config.secretAccessKey}`);
  const signature = createHmac('sha256', key).update(toSign).digest('hex');
  const res = await fetch(url, {
    signal,
    headers: {
      'x-amz-content-sha256': payload,
      'x-amz-date': date,
      Authorization: `AWS4-HMAC-SHA256 Credential=${config.accessKeyId}/${scope}, SignedHeaders=${signed}, Signature=${signature}`,
    },
  });
  if (!res.ok) {
    await res.body?.cancel();
    throw new Error(`R2 answered ${res.status} for ${name}`);
  }
  return res;
}
