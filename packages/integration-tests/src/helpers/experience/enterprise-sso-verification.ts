import { type ExperienceClient } from '#src/client/experience/index.js';

export const successfullyCreateEnterpriseSsoVerification = async (
  client: ExperienceClient,
  connectorId: string,
  payload: {
    redirectUri: string;
    state: string;
  }
) => {
  const { authorizationUri, verificationId } = await client.getEnterpriseSsoAuthorizationUri(
    connectorId,
    payload
  );

  expect(verificationId).toBeTruthy();
  expect(authorizationUri).toBeTruthy();

  return {
    verificationId,
    authorizationUri,
  };
};

export const successfullyVerifyEnterpriseSsoAuthorization = async (
  client: ExperienceClient,
  connectorId: string,
  payload: {
    verificationId: string;
    connectorData: Record<string, unknown>;
  }
) => {
  const { verificationId: verifiedVerificationId } = await client.verifyEnterpriseSsoAuthorization(
    connectorId,
    payload
  );

  expect(verifiedVerificationId).toBeTruthy();

  return verifiedVerificationId;
};

/** Verify the mock enterprise SSO identity into the interaction, without identifying anyone. */
export const verifyWithEnterpriseSso = async (
  client: ExperienceClient,
  connectorId: string,
  connectorData: Record<string, unknown>
) => {
  const { verificationId } = await successfullyCreateEnterpriseSsoVerification(
    client,
    connectorId,
    { redirectUri: 'http://localhost:3000', state: 'state' }
  );

  return successfullyVerifyEnterpriseSsoAuthorization(client, connectorId, {
    verificationId,
    connectorData,
  });
};

/** Verify the mock enterprise SSO identity and identify its user, without submitting. */
export const identifyWithEnterpriseSso = async (
  client: ExperienceClient,
  connectorId: string,
  connectorData: Record<string, unknown>
) => {
  const verificationId = await verifyWithEnterpriseSso(client, connectorId, connectorData);
  await client.identifyUser({ verificationId });
};
