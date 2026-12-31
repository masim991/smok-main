// When the sign-in cannot be renewed (no connection), supabase-js asks for data with the app's public key instead.
// The server then answers with no rows at all, and every record on the phone would look deleted on the account.
export const signedInFetch = (publicKey: string, send: typeof fetch): typeof fetch => (input, init) => {
  const url = typeof input === 'string' ? input : 'url' in input ? input.url : input.href
  if (url.includes('/rest/v1/') && new Headers(init?.headers).get('Authorization') === `Bearer ${publicKey}`) return Promise.reject(new TypeError('Network request failed'))
  return send(input, init)
}
