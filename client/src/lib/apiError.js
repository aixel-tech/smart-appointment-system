// Pull a user-facing message out of the API error envelope {error:{code,message}}
// (Arch §5), falling back to a network/unknown message. Also exposes the machine
// code and any field-level `details` for form mapping (FE §5.5).
export function parseApiError(error) {
  const envelope = error?.response?.data?.error;
  if (envelope) {
    return {
      code: envelope.code ?? 'ERROR',
      message: envelope.message ?? 'Something went wrong.',
      details: envelope.details ?? [],
    };
  }
  if (error?.request) {
    return { code: 'NETWORK', message: "Can't reach the server. Please try again.", details: [] };
  }
  return { code: 'ERROR', message: 'Something went wrong.', details: [] };
}
