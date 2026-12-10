import type {
  Context,
  FormInputSelectOption,
  GetHttpAuthenticationConfigRequest,
  JsonPrimitive,
  PluginDefinition,
} from "@yaakapp/api";
import type { Algorithm } from "jsonwebtoken";
import {
  buildHostedCallbackRedirectUri,
  DEFAULT_LOCALHOST_PORT,
  stopActiveServer,
} from "./callbackServer";
import { readCustomParams } from "./customParams";
import {
  type CallbackType,
  DEFAULT_PKCE_METHOD,
  genPkceCodeVerifier,
  getAuthorizationCode,
  PKCE_PLAIN,
  PKCE_SHA256,
} from "./grants/authorizationCode";
import {
  defaultJwtAlgorithm,
  getClientCredentials,
  jwtAlgorithms,
} from "./grants/clientCredentials";
import { getImplicit } from "./grants/implicit";
import { getPassword } from "./grants/password";
import type { AccessToken, TokenStoreArgs } from "./store";
import { deleteToken, getToken, resetDataDirKey } from "./store";

type GrantType = "authorization_code" | "implicit" | "password" | "client_credentials";

const grantTypes: FormInputSelectOption[] = [
  { label: "授权码", value: "authorization_code" },
  { label: "隐式授权", value: "implicit" },
  { label: "资源所有者密码凭据", value: "password" },
  { label: "客户端凭据", value: "client_credentials" },
];

const defaultGrantType = grantTypes[0]?.value;

function hiddenIfNot(
  grantTypes: GrantType[],
  ...other: ((values: GetHttpAuthenticationConfigRequest["values"]) => boolean)[]
) {
  return (_ctx: Context, { values }: GetHttpAuthenticationConfigRequest) => {
    const hasGrantType = grantTypes.find((t) => t === String(values.grantType ?? defaultGrantType));
    const hasOtherBools = other.every((t) => t(values));
    const show = hasGrantType && hasOtherBools;
    return { hidden: !show };
  };
}

const authorizationUrls = [
  "https://github.com/login/oauth/authorize",
  "https://account.box.com/api/oauth2/authorize",
  "https://accounts.google.com/o/oauth2/v2/auth",
  "https://api.imgur.com/oauth2/authorize",
  "https://bitly.com/oauth/authorize",
  "https://gitlab.example.com/oauth/authorize",
  "https://medium.com/m/oauth/authorize",
  "https://public-api.wordpress.com/oauth2/authorize",
  "https://slack.com/oauth/authorize",
  "https://todoist.com/oauth/authorize",
  "https://www.dropbox.com/oauth2/authorize",
  "https://www.linkedin.com/oauth/v2/authorization",
  "https://MY_SHOP.myshopify.com/admin/oauth/access_token",
  "https://appcenter.intuit.com/app/connect/oauth2/authorize",
];

const accessTokenUrls = [
  "https://github.com/login/oauth/access_token",
  "https://api-ssl.bitly.com/oauth/access_token",
  "https://api.box.com/oauth2/token",
  "https://api.dropboxapi.com/oauth2/token",
  "https://api.imgur.com/oauth2/token",
  "https://api.medium.com/v1/tokens",
  "https://gitlab.example.com/oauth/token",
  "https://public-api.wordpress.com/oauth2/token",
  "https://slack.com/api/oauth.access",
  "https://todoist.com/oauth/access_token",
  "https://www.googleapis.com/oauth2/v4/token",
  "https://www.linkedin.com/oauth/v2/accessToken",
  "https://MY_SHOP.myshopify.com/admin/oauth/authorize",
  "https://oauth.platform.intuit.com/oauth2/v1/tokens/bearer",
];

export const plugin: PluginDefinition = {
  dispose() {
    stopActiveServer();
  },
  authentication: {
    name: "oauth2",
    label: "OAuth 2.0",
    shortLabel: "OAuth 2",
    actions: [
      {
        label: "复制当前令牌",
        async onSelect(ctx, { contextId, values }) {
          const tokenArgs: TokenStoreArgs = {
            contextId,
            authorizationUrl: stringArg(values, "authorizationUrl"),
            accessTokenUrl: stringArg(values, "accessTokenUrl"),
            clientId: stringArg(values, "clientId"),
            username: usernameArg(values),
          };
          const token = await getToken(ctx, tokenArgs);
          if (token == null) {
            await ctx.toast.show({
              message: "没有可复制的令牌",
              color: "warning",
            });
          } else {
            await ctx.clipboard.copyText(token.response.access_token);
            await ctx.toast.show({
              message: "令牌已复制到剪贴板",
              icon: "copy",
              color: "success",
            });
          }
        },
      },
      {
        label: "删除令牌",
        async onSelect(ctx, { contextId, values }) {
          const tokenArgs: TokenStoreArgs = {
            contextId,
            authorizationUrl: stringArg(values, "authorizationUrl"),
            accessTokenUrl: stringArg(values, "accessTokenUrl"),
            clientId: stringArg(values, "clientId"),
            username: usernameArg(values),
          };
          if (await deleteToken(ctx, tokenArgs)) {
            await ctx.toast.show({
              message: "令牌已删除",
              color: "success",
            });
          } else {
            await ctx.toast.show({
              message: "没有可删除的令牌",
              color: "warning",
            });
          }
        },
      },
      {
        label: "清除窗口会话",
        async onSelect(ctx, { contextId }) {
          await resetDataDirKey(ctx, contextId);
        },
      },
    ],
    args: [
      {
        type: "select",
        name: "grantType",
        label: "授权类型",
        defaultValue: defaultGrantType,
        options: grantTypes,
      },
      {
        type: "select",
        name: "clientCredentialsMethod",
        label: "认证方式",
        description:
          '"Client Secret" sends client_secret. \n' + '"Client Assertion" sends a signed JWT.',
        defaultValue: "client_secret",
        options: [
          { label: "客户端密钥", value: "client_secret" },
          { label: "客户端断言", value: "client_assertion" },
        ],
        dynamic: hiddenIfNot(["client_credentials"]),
      },
      {
        type: "text",
        name: "clientId",
        label: "客户端 ID",
        optional: true,
      },
      {
        type: "text",
        name: "clientSecret",
        label: "客户端密钥",
        optional: true,
        password: true,
        dynamic: hiddenIfNot(
          ["authorization_code", "password", "client_credentials"],
          (values) => values.clientCredentialsMethod === "client_secret",
        ),
      },
      {
        type: "select",
        name: "clientAssertionAlgorithm",
        label: "JWT 算法",
        defaultValue: defaultJwtAlgorithm,
        options: jwtAlgorithms.map((value) => ({
          label: value === "none" ? "None" : value,
          value,
        })),
        dynamic: hiddenIfNot(
          ["client_credentials"],
          ({ clientCredentialsMethod }) => clientCredentialsMethod === "client_assertion",
        ),
      },
      {
        type: "text",
        name: "clientAssertionSecret",
        label: "JWT 密钥",
        description: "支持 HMAC、PEM 或 JWK，请在上方选择与密钥匹配的算法。",
        password: true,
        optional: true,
        multiLine: true,
        dynamic: hiddenIfNot(
          ["client_credentials"],
          ({ clientCredentialsMethod }) => clientCredentialsMethod === "client_assertion",
        ),
      },
      {
        type: "checkbox",
        name: "clientAssertionSecretBase64",
        label: "JWT 密钥已用 Base64 编码",
        dynamic: hiddenIfNot(
          ["client_credentials"],
          ({ clientCredentialsMethod }) => clientCredentialsMethod === "client_assertion",
        ),
      },
      {
        type: "text",
        name: "authorizationUrl",
        optional: true,
        label: "授权 URL",
        dynamic: hiddenIfNot(["authorization_code", "implicit"]),
        placeholder: authorizationUrls[0],
        completionOptions: authorizationUrls.map((url) => ({
          label: url,
          value: url,
        })),
      },
      {
        type: "text",
        name: "accessTokenUrl",
        optional: true,
        label: "访问令牌 URL",
        placeholder: accessTokenUrls[0],
        dynamic: hiddenIfNot(["authorization_code", "password", "client_credentials"]),
        completionOptions: accessTokenUrls.map((url) => ({
          label: url,
          value: url,
        })),
      },
      {
        type: "banner",
        inputs: [
          {
            type: "checkbox",
            name: "useExternalBrowser",
            label: "使用外部浏览器",
            description:
              "Open authorization URL in your system browser instead of the embedded browser. " +
              "Useful when the OAuth provider blocks embedded browsers or you need existing browser sessions.",
            dynamic: hiddenIfNot(["authorization_code", "implicit"]),
          },
          {
            type: "text",
            name: "redirectUri",
            label: "重定向 URI（可填写任意有效 URL）",
            placeholder: "https://mysite.example.com/oauth/callback",
            description:
              "OAuth 服务完成授权后跳转到的 URI。Yaak 的内置浏览器会拦截此跳转，因此可填写任意有效 URI。",
            optional: true,
            dynamic: hiddenIfNot(
              ["authorization_code", "implicit"],
              ({ useExternalBrowser }) => !useExternalBrowser,
            ),
          },
          {
            type: "h_stack",
            inputs: [
              {
                type: "select",
                name: "callbackType",
                label: "回调方式",
                description:
                  "「托管重定向」使用 Yaak 托管的外部端点。「本机回调」启动本地服务接收回调。",
                defaultValue: "hosted",
                options: [
                  { label: "托管重定向", value: "hosted" },
                  { label: "本机回调", value: "localhost" },
                ],
                dynamic: hiddenIfNot(
                  ["authorization_code", "implicit"],
                  ({ useExternalBrowser }) => !!useExternalBrowser,
                ),
              },
              {
                type: "text",
                name: "callbackPort",
                label: "回调端口",
                placeholder: `${DEFAULT_LOCALHOST_PORT}`,
                description:
                  "Port for the local callback server. Defaults to " +
                  DEFAULT_LOCALHOST_PORT +
                  " if empty.",
                optional: true,
                dynamic: hiddenIfNot(
                  ["authorization_code", "implicit"],
                  ({ useExternalBrowser }) => !!useExternalBrowser,
                ),
              },
            ],
          },
          {
            type: "banner",
            color: "info",
            inputs: [
              {
                type: "markdown",
                content: "Redirect URI to Register",
                async dynamic(_ctx, { values }) {
                  const grantType = String(values.grantType ?? defaultGrantType);
                  const useExternalBrowser = !!values.useExternalBrowser;
                  const callbackType = (stringArg(values, "callbackType") ||
                    "localhost") as CallbackType;

                  // Only show for authorization_code and implicit with external browser enabled
                  if (
                    !["authorization_code", "implicit"].includes(grantType) ||
                    !useExternalBrowser
                  ) {
                    return { hidden: true };
                  }

                  // Compute the redirect URI based on callback type
                  const port = intArg(values, "callbackPort") || DEFAULT_LOCALHOST_PORT;
                  let redirectUri: string;
                  if (callbackType === "hosted") {
                    redirectUri = buildHostedCallbackRedirectUri(port);
                  } else {
                    redirectUri = `http://127.0.0.1:${port}/callback`;
                  }

                  return {
                    hidden: false,
                    content: `Register \`${redirectUri}\` as a redirect URI with your OAuth provider.`,
                  };
                },
              },
            ],
          },
        ],
      },
      {
        type: "text",
        name: "state",
        label: "状态参数",
        optional: true,
        dynamic: hiddenIfNot(["authorization_code", "implicit"]),
      },
      { type: "text", name: "scope", label: "权限范围", optional: true },
      { type: "text", name: "audience", label: "受众", optional: true },
      {
        type: "select",
        name: "tokenName",
        label: "用于授权的令牌",
        description:
          'Select which token to send in the "Authorization: Bearer" header. Most APIs expect ' +
          "access_token, but some (like OpenID Connect) require id_token.",
        defaultValue: "access_token",
        options: [
          { label: "access_token", value: "access_token" },
          { label: "id_token", value: "id_token" },
        ],
        dynamic: hiddenIfNot(["authorization_code", "implicit"]),
      },
      {
        type: "banner",
        inputs: [
          {
            type: "checkbox",
            name: "usePkce",
            label: "使用 PKCE",
            dynamic: hiddenIfNot(["authorization_code"]),
          },
          {
            type: "select",
            name: "pkceChallengeMethod",
            label: "质询码生成方式",
            options: [
              { label: "SHA-256", value: PKCE_SHA256 },
              { label: "Plain", value: PKCE_PLAIN },
            ],
            defaultValue: DEFAULT_PKCE_METHOD,
            dynamic: hiddenIfNot(["authorization_code"], ({ usePkce }) => !!usePkce),
          },
          {
            type: "text",
            name: "pkceCodeChallenge",
            label: "验证码",
            placeholder: "留空时自动生成",
            optional: true,
            dynamic: hiddenIfNot(["authorization_code"], ({ usePkce }) => !!usePkce),
          },
        ],
      },
      {
        type: "h_stack",
        inputs: [
          {
            type: "text",
            name: "username",
            label: "用户名",
            optional: true,
            dynamic: hiddenIfNot(["password"]),
          },
          {
            type: "text",
            name: "password",
            label: "密码",
            password: true,
            optional: true,
            dynamic: hiddenIfNot(["password"]),
          },
        ],
      },
      {
        type: "select",
        name: "responseType",
        label: "响应类型",
        defaultValue: "token",
        options: [
          { label: "访问令牌", value: "token" },
          { label: "ID 令牌", value: "id_token" },
          { label: "ID 令牌和访问令牌", value: "id_token token" },
        ],
        dynamic: hiddenIfNot(["implicit"]),
      },
      {
        type: "accordion",
        label: "高级",
        inputs: [
          {
            type: "text",
            name: "headerName",
            label: "请求头名称",
            defaultValue: "Authorization",
          },
          {
            type: "text",
            name: "headerPrefix",
            label: "请求头前缀",
            optional: true,
            defaultValue: "Bearer",
          },
          {
            type: "select",
            name: "credentials",
            label: "凭据发送方式",
            defaultValue: "body",
            options: [
              { label: "放在请求体中", value: "body" },
              { label: "使用 Basic 认证", value: "basic" },
            ],
            dynamic: (_ctx: Context, { values }: GetHttpAuthenticationConfigRequest) => ({
              hidden:
                values.grantType === "client_credentials" &&
                values.clientCredentialsMethod === "client_assertion",
            }),
          },
          {
            type: "key_value",
            name: "authorizationParams",
            label: "授权参数",
            description: "追加到授权 URL 的查询参数。",
            optional: true,
            dynamic: hiddenIfNot(["authorization_code", "implicit"]),
          },
          {
            type: "key_value",
            name: "tokenHeaders",
            label: "令牌请求头",
            description: "获取令牌时发送的请求头。刷新令牌时也沿用，除非另行配置。",
            optional: true,
            dynamic: hiddenIfNot(["authorization_code", "password", "client_credentials"]),
          },
          {
            type: "key_value",
            name: "tokenBodyParams",
            label: "令牌请求体参数",
            description: "获取令牌时发送的表单参数。刷新令牌时也沿用，除非另行配置。",
            optional: true,
            dynamic: hiddenIfNot(["authorization_code", "password", "client_credentials"]),
          },
          {
            type: "key_value",
            name: "refreshHeaders",
            label: "刷新令牌请求头",
            description: "仅在刷新令牌时发送的请求头。",
            optional: true,
            dynamic: hiddenIfNot(["authorization_code", "password"]),
          },
          {
            type: "key_value",
            name: "refreshBodyParams",
            label: "刷新令牌请求体参数",
            description: "仅在刷新令牌时发送的表单参数。",
            optional: true,
            dynamic: hiddenIfNot(["authorization_code", "password"]),
          },
        ],
      },
      {
        type: "accordion",
        label: "访问令牌响应",
        inputs: [],
        async dynamic(ctx, { contextId, values }) {
          const tokenArgs: TokenStoreArgs = {
            contextId,
            authorizationUrl: stringArg(values, "authorizationUrl"),
            accessTokenUrl: stringArg(values, "accessTokenUrl"),
            clientId: stringArg(values, "clientId"),
            username: usernameArg(values),
          };
          const token = await getToken(ctx, tokenArgs);
          if (token == null) {
            return { hidden: true };
          }
          return {
            label: "访问令牌响应",
            inputs: [
              {
                type: "editor",
                name: "response",
                defaultValue: JSON.stringify(token.response, null, 2),
                hideLabel: true,
                readOnly: true,
                language: "json",
              },
            ],
          };
        },
      },
    ],
    async onApply(ctx, { values, contextId }) {
      const headerPrefix = stringArg(values, "headerPrefix");
      const grantType = stringArg(values, "grantType") as GrantType;
      const credentialsInBody = values.credentials === "body";
      const customParams = readCustomParams(values);
      const tokenName = values.tokenName === "id_token" ? "id_token" : "access_token";

      // Build external browser options if enabled
      const useExternalBrowser = !!values.useExternalBrowser;
      const externalBrowserOptions = useExternalBrowser
        ? {
            useExternalBrowser: true,
            callbackType: (stringArg(values, "callbackType") || "localhost") as CallbackType,
            callbackPort: intArg(values, "callbackPort") ?? undefined,
          }
        : undefined;

      let token: AccessToken;
      if (grantType === "authorization_code") {
        const authorizationUrl = stringArg(values, "authorizationUrl");
        const accessTokenUrl = stringArg(values, "accessTokenUrl");
        token = await getAuthorizationCode(ctx, contextId, {
          accessTokenUrl:
            accessTokenUrl === "" || accessTokenUrl.match(/^https?:\/\//)
              ? accessTokenUrl
              : `https://${accessTokenUrl}`,
          authorizationUrl:
            authorizationUrl === "" || authorizationUrl.match(/^https?:\/\//)
              ? authorizationUrl
              : `https://${authorizationUrl}`,
          clientId: stringArg(values, "clientId"),
          clientSecret: stringArg(values, "clientSecret"),
          redirectUri: stringArgOrNull(values, "redirectUri"),
          scope: stringArgOrNull(values, "scope"),
          audience: stringArgOrNull(values, "audience"),
          state: stringArgOrNull(values, "state"),
          credentialsInBody,
          pkce: values.usePkce
            ? {
                challengeMethod: stringArg(values, "pkceChallengeMethod") || DEFAULT_PKCE_METHOD,
                codeVerifier: stringArg(values, "pkceCodeVerifier") || genPkceCodeVerifier(),
              }
            : null,
          tokenName: tokenName,
          externalBrowser: externalBrowserOptions,
          customParams,
        });
      } else if (grantType === "implicit") {
        const authorizationUrl = stringArg(values, "authorizationUrl");
        token = await getImplicit(ctx, contextId, {
          authorizationUrl: authorizationUrl.match(/^https?:\/\//)
            ? authorizationUrl
            : `https://${authorizationUrl}`,
          clientId: stringArg(values, "clientId"),
          redirectUri: stringArgOrNull(values, "redirectUri"),
          responseType: stringArg(values, "responseType"),
          scope: stringArgOrNull(values, "scope"),
          audience: stringArgOrNull(values, "audience"),
          state: stringArgOrNull(values, "state"),
          tokenName: tokenName,
          externalBrowser: externalBrowserOptions,
          customParams,
        });
      } else if (grantType === "client_credentials") {
        const accessTokenUrl = stringArg(values, "accessTokenUrl");
        token = await getClientCredentials(ctx, contextId, {
          accessTokenUrl: accessTokenUrl.match(/^https?:\/\//)
            ? accessTokenUrl
            : `https://${accessTokenUrl}`,
          clientId: stringArg(values, "clientId"),
          clientAssertionAlgorithm: stringArg(values, "clientAssertionAlgorithm") as Algorithm,
          clientSecret: stringArg(values, "clientSecret"),
          clientCredentialsMethod: stringArg(values, "clientCredentialsMethod"),
          clientAssertionSecret: stringArg(values, "clientAssertionSecret"),
          clientAssertionSecretBase64: !!values.clientAssertionSecretBase64,
          scope: stringArgOrNull(values, "scope"),
          audience: stringArgOrNull(values, "audience"),
          credentialsInBody,
          customParams,
        });
      } else if (grantType === "password") {
        const accessTokenUrl = stringArg(values, "accessTokenUrl");
        token = await getPassword(ctx, contextId, {
          accessTokenUrl: accessTokenUrl.match(/^https?:\/\//)
            ? accessTokenUrl
            : `https://${accessTokenUrl}`,
          clientId: stringArg(values, "clientId"),
          clientSecret: stringArg(values, "clientSecret"),
          username: stringArg(values, "username"),
          password: stringArg(values, "password"),
          scope: stringArgOrNull(values, "scope"),
          audience: stringArgOrNull(values, "audience"),
          credentialsInBody,
          customParams,
        });
      } else {
        throw new Error(`Invalid grant type ${String(grantType)}`);
      }

      const headerName = stringArg(values, "headerName") || "Authorization";
      const headerValue = `${headerPrefix} ${token.response[tokenName] ?? ""}`.trim();
      return { setHeaders: [{ name: headerName, value: headerValue }] };
    },
  },
};

function stringArgOrNull(
  values: Record<string, JsonPrimitive | undefined>,
  name: string,
): string | null {
  const arg = values[name];
  if (arg == null || arg === "") return null;
  return `${arg}`;
}

/** Only the password grant stores its token under a username, so the others must not key by one */
function usernameArg(values: Record<string, JsonPrimitive | undefined>): string | null {
  const grantType = String(values.grantType ?? defaultGrantType);
  return grantType === "password" ? stringArgOrNull(values, "username") : null;
}

function stringArg(values: Record<string, JsonPrimitive | undefined>, name: string): string {
  const arg = stringArgOrNull(values, name);
  if (!arg) return "";
  return arg;
}

function intArg(values: Record<string, JsonPrimitive | undefined>, name: string): number | null {
  const arg = values[name];
  if (arg == null || arg === "") return null;
  const num = parseInt(`${arg}`, 10);
  return Number.isNaN(num) ? null : num;
}
