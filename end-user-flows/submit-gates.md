# Submit & MFA gates (`ExperienceInteraction.submit()`)

## Gate order

```mermaid
flowchart TD
  start(["Identified interaction enters submit()"]) --> g0["0. Captcha<br/>422 session.captcha_failed"]
  g0 --> fp{"ForgotPassword?"}
  fp -->|yes| fp_exit(["Reset password & exit"])
  fp -->|no| g1["1. Requested ACR pre-check<br/>403 session.step_up.require_verification -> /step-up<br/>422 user.missing_profile (isEstablishment) -> /continue/:method<br/>Unreachable ACR -> unmet_authentication_requirements"]
  g1 --> g2["2. Sign-in MFA verification<br/>403 session.mfa.require_mfa_verification -> /mfa-verification or /mfa-verification/:factor"]
  g2 --> g3["3. Mandatory profile<br/>422 user.missing_profile -> /continue/:method"]
  g3 --> g4["4. Passkey prompt<br/>422 user.passkey_preferred -> /create-passkey"]
  g4 --> g5[["5. MFA enrollment & suggestions<br/>assertMfaFulfilled() (see below)"]]
  g5 --> g6["6. Trusted device opt-in<br/>422 session.trusted_device_suggest_opt_in -> /trusted-device"]
  g6 --> g7["7. Final requested ACR assertion<br/>403 session.step_up.acr_not_satisfied -> /step-up (pure step-up)"]
  g7 --> finalize["Finalize interaction & write user / session state"]
  finalize --> done(["OIDC redirect"])
```

## Gate 5: MFA enrollment & suggestions

```mermaid
flowchart TD
  g5a["5a. Optional MFA enablement<br/>(skipped under asNoSkipMandatoryPolicy)<br/>422 user.suggest_mfa -> /mfa-onboarding"]
  g5b["5b. Required MFA binding<br/>422 user.missing_mfa -> /mfa-binding or /mfa-binding/:factor"]
  g5c["5c. Additional MFA suggestion<br/>(when skipAdditionalBindingSuggestion is off)<br/>422 session.mfa.suggest_additional_mfa -> /mfa-binding or /mfa-binding/:factor"]
  g5d["5d. Backup code binding<br/>422 session.mfa.backup_code_required -> /mfa-binding/BackupCode"]
  g5a --> g5b
  g5b -->|exempt / user skipped| g6_exit(["Continue to Gate 6"])
  g5b -->|required / bound| g5c
  g5c --> g5d
```

`canBindMfa()` / `getMfaBindingBlock()` gates binding prompts in Gates 4, 5c, and 5d: a password-only sign-in that skipped Gate 2 may not enroll an MFA factor or passkey before proving an existing factor.

## Entry exemptions

| Gate | Sign-in | Register | Enterprise SSO | Passkey sign-in | Forgot password |
| --- | --- | --- | --- | --- | --- |
| 0. Captcha | Runs | Runs | Runs | Runs | Runs, then resets password & exits |
| 1. Requested ACR pre-check | `guardFirstFactor()` | `guardUnreachableRequestedAcr()` | `guardFirstFactor()` / `guardUnreachableRequestedAcr()` | `guardFirstFactor()` | Skipped (exited) |
| 2. Sign-in MFA verification | Runs | Skipped | Sign-in: skipped with `bypassMfa` on unless requested `mfa` ACR unmet, runs with it off; register: skipped | Skipped unless requested `mfa` ACR unmet | Skipped (exited) |
| 3. Mandatory profile | Runs | Runs | Skipped | Runs | Skipped (exited) |
| 4. Passkey prompt | Runs | Runs | Skipped | Runs | Skipped (exited) |
| 5. MFA enrollment (5a–5d) | Runs | Runs | Skipped with `bypassMfa` on unless requested `mfa` ACR unmet or requested enrollment applies, runs with it off | Runs | Skipped (exited) |
| 6. Trusted device opt-in | Runs (if eligible MFA proof) | Runs (if eligible MFA proof) | Runs (if eligible MFA proof) | Runs (if eligible MFA proof) | Skipped (exited) |
| 7. Final requested ACR | Runs | Runs | Runs | Runs | Skipped (exited) |

Enterprise SSO connectors with `bypassMfa` on exempt Gates 2 and 5 when the verified SSO record identified or created the user, and allow that user to bind a new factor on sign-in. Requested MFA or enrollment still applies. When the SSO identity is linked, or about to be linked on submission, through another connector, that connector must have `bypassMfa` on too. An identity not linked to the user yet also depends on the connectors of the user's other identities of the same issuer. With `bypassMfa` off, the tenant's MFA policy applies as it does to other sign-in methods. The setting is not stored in the interaction, so a change applies from the next request.

Social connectors with `skipMfa` enabled exempt Gates 2 and 5 only when the verified social record identified or created the user. Explicit user or organization requirements, triggered adaptive MFA, and requested MFA or enrollment still apply. The exemption does not authorize binding a new factor, issue a trusted-device credential, or raise the ACR. Linking a social identity does not grant the exemption.

Social sign-in and registration also skip Gate 3 (`Mandatory profile`) when `skipRequiredIdentifiers` is enabled in the social sign-in settings. Entry flows: [sign-in-flow.md](./sign-in-flow.md), [register-flow.md](./register-flow.md), [forgot-password-flow.md](./forgot-password-flow.md).

## Implementation & matrix test links

| Gate / Aspect | Implementation | Matrix tests / Experience error handler |
| --- | --- | --- |
| `submit()` orchestration | [ExperienceInteraction.submit()](../packages/core/src/routes/experience/classes/experience-interaction.ts) | [use-submit-interaction-error-handler.ts](../packages/experience/src/hooks/use-submit-interaction-error-handler.ts) |
| 0. Captcha | [guardCaptcha()](../packages/core/src/routes/experience/classes/experience-interaction.ts) | — |
| 1. Requested ACR pre-check | [guardFirstFactor()](../packages/core/src/routes/experience/classes/experience-interaction.ts), [guardUnreachableRequestedAcr()](../packages/core/src/routes/experience/classes/experience-interaction.ts) | [use-submit-interaction-error-handler.ts](../packages/experience/src/hooks/use-submit-interaction-error-handler.ts) |
| 2. Sign-in MFA verification | [guardMfaVerificationStatus()](../packages/core/src/routes/experience/classes/experience-interaction.ts), [resolveMfaVerificationRequirement()](../packages/core/src/routes/experience/classes/libraries/mfa-verification-decision.ts) | [`resolveMfaVerificationRequirement decision matrix`](../packages/core/src/routes/experience/classes/libraries/mfa-verification-decision.test.ts), [`ExperienceInteraction MFA verification audit log and binding agreement`](../packages/core/src/routes/experience/classes/experience-interaction.mfa-verification-reason.test.ts), [use-mfa-error-handler.ts](../packages/experience/src/hooks/use-mfa-error-handler.ts) |
| Binding eligibility (`canBindMfa`) | [canBindMfa()](../packages/core/src/routes/experience/classes/experience-interaction.ts), [getMfaBindingBlock()](../packages/core/src/routes/experience/classes/experience-interaction.ts) | Covered by [`ExperienceInteraction MFA verification audit log and binding agreement`](../packages/core/src/routes/experience/classes/experience-interaction.mfa-verification-reason.test.ts) |
| 3. Mandatory profile | [Profile.assertUserMandatoryProfileFulfilled()](../packages/core/src/routes/experience/classes/profile.ts) | [use-submit-interaction-error-handler.ts](../packages/experience/src/hooks/use-submit-interaction-error-handler.ts) |
| 4. Passkey prompt | [Mfa.assertPasskeySignInFulfilled()](../packages/core/src/routes/experience/classes/mfa.ts) | [use-missing-passkey-error-handler.ts](../packages/experience/src/hooks/use-missing-passkey-error-handler.ts) |
| 5. MFA enrollment (5a–5d) | [Mfa.assertMfaFulfilled()](../packages/core/src/routes/experience/classes/mfa.ts), [assertUserMandatoryMfaFulfilled()](../packages/core/src/routes/experience/classes/mfa.ts), [resolvePreBindMfaEnrollment()](../packages/core/src/routes/experience/classes/libraries/mfa-enrollment-decision.ts), [resolveMfaEnrollmentRequirement()](../packages/core/src/routes/experience/classes/libraries/mfa-enrollment-decision.ts), [mfa-additional-suggestion.ts](../packages/core/src/routes/experience/classes/libraries/mfa-additional-suggestion.ts) | [`resolveMfaEnrollmentRequirement`](../packages/core/src/routes/experience/classes/libraries/mfa-enrollment-decision.test.ts), [use-mfa-error-handler.ts](../packages/experience/src/hooks/use-mfa-error-handler.ts) |
| 6. Trusted device opt-in | [TrustedDevice.assertOptInDecision()](../packages/core/src/routes/experience/classes/trusted-device.ts) | [use-trusted-device-opt-in-error-handler.ts](../packages/experience/src/hooks/use-trusted-device-opt-in-error-handler.ts) |
| 7. Final requested ACR | [experience-interaction.ts](../packages/core/src/routes/experience/classes/experience-interaction.ts) | [use-step-up-error-handler.ts](../packages/experience/src/hooks/use-step-up-error-handler.ts) |
