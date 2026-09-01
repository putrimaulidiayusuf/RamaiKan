// Cryptographic utility helper for simulated payment callbacks and HMAC-SHA256 generation

export async function generatePaymentSignature(
  transactionId: string,
  orderId: string,
  status: string,
  secret: string = import.meta.env.VITE_JWT_SECRET || 'ramaikan-dev-secret-change-in-production'
): Promise<string> {
  const message = `${transactionId}:${orderId}:${status}`;
  const enc = new TextEncoder();
  const keyData = enc.encode(secret);
  const msgData = enc.encode(message);

  const cryptoKey = await window.crypto.subtle.importKey(
    'raw',
    keyData,
    { name: 'HMAC', hash: 'SHA-256' },
    false,
    ['sign']
  );

  const signatureBuffer = await window.crypto.subtle.sign('HMAC', cryptoKey, msgData);
  return Array.from(new Uint8Array(signatureBuffer))
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
}
