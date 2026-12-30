import { type SnakeCaseOidcConfig } from '@logto/schemas';
import { useContext } from 'react';
import useSWR from 'swr';

import { GuideContext } from '@/components/Guide';
import { openIdProviderConfigPath } from '@/consts/oidc';
import CodeEditor from '@/ds-components/CodeEditor';
import { type RequestError } from '@/hooks/use-api';
import { applyDomain } from '@/utils/url';

export default function AiPluginJson() {
  const { endpoint } = useContext(GuideContext);
  const { data } = useSWR<SnakeCaseOidcConfig, RequestError>(openIdProviderConfigPath);
  const domain = endpoint ? new URL(endpoint).host : undefined;
  const authorizationEndpoint = applyDomain(data?.authorization_endpoint ?? '[LOADING]', domain);
  const authorizationUrl = applyDomain(data?.token_endpoint ?? '[LOADING]', domain);

  return (
    <CodeEditor
      isReadonly
      language="json"
      value={`"auth": {
  "type": "oauth",
  "client_url": "${authorizationEndpoint}",
  "scope": "profile", // A placeholder scope, to make sure the \`scope\` parameter is not empty
  "authorization_url": "${authorizationUrl}",
  "authorization_content_type": "application/json",
  "verification_tokens": {
    "openai": "Replace_this_string_with_the_verification_token_generated_in_the_ChatGPT_UI"
  }
}`}
    />
  );
}
