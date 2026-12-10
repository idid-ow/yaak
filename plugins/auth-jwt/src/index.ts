import type { PluginDefinition } from "@yaakapp/api";
import jwt from "jsonwebtoken";

const algorithms = [
  "HS256",
  "HS384",
  "HS512",
  "RS256",
  "RS384",
  "RS512",
  "PS256",
  "PS384",
  "PS512",
  "ES256",
  "ES384",
  "ES512",
  "none",
] as const;

const defaultAlgorithm = algorithms[0];

export const plugin: PluginDefinition = {
  authentication: {
    name: "jwt",
    label: "JWT Bearer",
    shortLabel: "JWT",
    args: [
      {
        type: "select",
        name: "algorithm",
        label: "算法",
        hideLabel: true,
        defaultValue: defaultAlgorithm,
        options: algorithms.map((value) => ({ label: value === "none" ? "None" : value, value })),
      },
      {
        type: "text",
        name: "secret",
        label: "密钥或私钥",
        password: true,
        optional: true,
        multiLine: true,
      },
      {
        type: "checkbox",
        name: "secretBase64",
        label: "密钥已用 Base64 编码",
      },
      {
        type: "editor",
        name: "payload",
        label: "JWT 载荷",
        language: "json",
        defaultValue: '{\n  "foo": "bar"\n}',
        placeholder: "{ }",
      },
      {
        type: "accordion",
        label: "高级",
        inputs: [
          {
            type: "editor",
            name: "headers",
            label: "JWT 头部",
            description: "与自动生成的头字段（如 alg）合并，可在此添加 kid 等字段。",
            language: "json",
            defaultValue: "{}",
            placeholder: "{ }",
            optional: true,
          },
          {
            type: "select",
            name: "location",
            label: "行为",
            defaultValue: "header",
            options: [
              { label: "写入请求头", value: "header" },
              { label: "追加查询参数", value: "query" },
            ],
          },
          {
            type: "h_stack",
            inputs: [
              {
                type: "text",
                name: "name",
                label: "请求头名称",
                defaultValue: "Authorization",
                optional: true,
                description: "要添加到请求中的头字段名称",
              },
              {
                type: "text",
                name: "headerPrefix",
                label: "请求头前缀",
                optional: true,
                defaultValue: "Bearer",
              },
            ],
            dynamic(_ctx, args) {
              if (args.values.location === "query") {
                return {
                  hidden: true,
                };
              }
            },
          },
          {
            type: "text",
            name: "name",
            label: "参数名称",
            description: "要添加到请求中的查询参数名称",
            defaultValue: "token",
            optional: true,
            dynamic(_ctx, args) {
              if (args.values.location !== "query") {
                return {
                  hidden: true,
                };
              }
            },
          },
        ],
      },
    ],
    async onApply(_ctx, { values }) {
      const { algorithm, secret: _secret, secretBase64, payload, headers } = values;
      const secret = secretBase64 ? Buffer.from(`${_secret}`, "base64") : `${_secret}`;

      const parsedHeaders = headers ? JSON.parse(`${headers}`) : undefined;

      const token = jwt.sign(`${payload}`, secret, {
        algorithm: algorithm as (typeof algorithms)[number],
        // Extra header fields are merged with the auto-generated header (which includes alg)
        header: parsedHeaders as jwt.JwtHeader | undefined,
      });

      if (values.location === "query") {
        const paramName = String(values.name || "token");
        return { setQueryParameters: [{ name: paramName, value: token }] };
      }
      const headerPrefix = values.headerPrefix != null ? values.headerPrefix : "Bearer";
      const headerName = String(values.name || "Authorization");
      const headerValue = `${headerPrefix} ${token}`.trim();
      return { setHeaders: [{ name: headerName, value: headerValue }] };
    },
  },
};
