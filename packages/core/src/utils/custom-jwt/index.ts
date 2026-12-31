import {
  type CustomJwtErrorBody,
  customJwtErrorBodyGuard,
  CustomJwtErrorCode,
} from '@logto/schemas';
import { conditional, trySafe } from '@silverhand/essentials';
import { type ResponseError } from '@withtyped/client';
import { type HTTPError } from 'got';
import { z } from 'zod';

import RequestError from '#src/errors/RequestError/index.js';
import { ScriptExecutionError } from '#src/libraries/script-runner/errors.js';

/**
 * Parse the withtyped ResponseError body.
 * @see {@link https://github.com/withtyped/withtyped/blob/master/packages/server/src/index.ts} handleError method
 */
const errorResponseBodyGuard = z.object({
  message: z.string(),
  error: z.unknown().optional(),
});

type ErrorResponseBody = z.infer<typeof errorResponseBodyGuard>;

/**
 * Extract and parse the @see {ResponseError} body
 *
 * @param {ResponseError} error - The ResponseError instance
 * @throws {RequestError} when can not parse the ResponseError body
 * @returns {Promise<ErrorResponseBody>} Parsed error response body
 */
export const parseCustomJwtResponseError = async (
  error: ResponseError
): Promise<ErrorResponseBody> => {
  const errorResponseResult = errorResponseBodyGuard.safeParse(await error.response.json());

  // Should not happen: Can not parse the ResponseError body.
  if (!errorResponseResult.success) {
    throw new RequestError(
      {
        code: 'jwt_customizer.general',
        status: 500,
      },
      { message: error.message }
    );
  }

  return errorResponseResult.data;
};

/**
 * Safely check if the error is an access denied error.
 */
export const isAccessDeniedError = (
  error: unknown
): error is CustomJwtErrorBody & { code: CustomJwtErrorCode.AccessDenied } => {
  const errorData = customJwtErrorBodyGuard.safeParse(error);
  return errorData.success && errorData.data.code === CustomJwtErrorCode.AccessDenied;
};

/**
 * This function is used to convert the GOT @see {HTTPError} from Azure Functions response
 * to @see {ScriptExecutionError} for unified error handling.
 *
 * - extract the response body from  @see {HTTPError}
 * - convert to @see {ErrorResponseBody}
 * - create a new @see {ScriptExecutionError} with the extracted data
 */
export const parseAzureFunctionsResponseError = (error: HTTPError): ScriptExecutionError => {
  const { statusCode, body } = error.response;

  const responseBody =
    conditional(
      typeof body === 'string' &&
        // eslint-disable-next-line no-restricted-syntax
        trySafe(() => JSON.parse(body) as unknown)
    ) ?? body;

  const parsedBody = errorResponseBodyGuard.omit({ error: true }).safeParse(responseBody);

  const errorResponseData: ErrorResponseBody = {
    message: parsedBody.success ? parsedBody.data.message : error.message,
    error: responseBody,
  };

  return new ScriptExecutionError(errorResponseData, statusCode);
};
