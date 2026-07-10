// Typed application error carrying an HTTP status and a stable machine `code`
// for the response envelope (Arch §5, SEC §7). Throw these from services and
// controllers; the central error handler turns them into { error: {code,message} }.
export class ApiError extends Error {
  constructor(statusCode, code, message) {
    super(message);
    this.name = 'ApiError';
    this.statusCode = statusCode;
    this.code = code;
  }

  static badRequest(message, code = 'BAD_REQUEST') {
    return new ApiError(400, code, message);
  }

  static unauthorized(message = 'Authentication required', code = 'UNAUTHORIZED') {
    return new ApiError(401, code, message);
  }

  static forbidden(message = 'Forbidden', code = 'FORBIDDEN') {
    return new ApiError(403, code, message);
  }

  static notFound(message = 'Not found', code = 'NOT_FOUND') {
    return new ApiError(404, code, message);
  }

  static conflict(message, code = 'CONFLICT') {
    return new ApiError(409, code, message);
  }

  static badGateway(message = 'Upstream service error', code = 'BAD_GATEWAY') {
    return new ApiError(502, code, message);
  }
}

export default ApiError;
