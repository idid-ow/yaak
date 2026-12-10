import { URL } from "node:url";
import type { PluginDefinition } from "@yaakapp/api";
import type { CallHttpAuthenticationResponse } from "@yaakapp-internal/plugins";
import type { Request } from "aws4";
import aws4 from "aws4";

export const plugin: PluginDefinition = {
  authentication: {
    name: "awsv4",
    label: "AWS 签名",
    shortLabel: "AWS v4",
    args: [
      { name: "accessKeyId", label: "访问密钥 ID", type: "text", password: true },
      {
        name: "secretAccessKey",
        label: "秘密访问密钥",
        type: "text",
        password: true,
      },
      {
        name: "service",
        label: "服务名称",
        type: "text",
        defaultValue: "sts",
        placeholder: "sts",
        description: "接收请求的 AWS 服务，例如 sts、s3 或 sqs。",
      },
      {
        name: "region",
        label: "区域",
        type: "text",
        placeholder: "us-east-1",
        description: "接收请求的 AWS 区域，默认为 us-east-1。",
        optional: true,
      },
      {
        name: "sessionToken",
        label: "会话令牌",
        type: "text",
        password: true,
        optional: true,
        description: "仅在使用临时凭据时填写。",
      },
    ],
    onApply(_ctx, { values, ...args }): CallHttpAuthenticationResponse {
      const accessKeyId = String(values.accessKeyId || "");
      const secretAccessKey = String(values.secretAccessKey || "");
      const sessionToken = String(values.sessionToken || "") || undefined;

      const url = new URL(args.url);

      const headers: NonNullable<Request["headers"]> = {};
      for (const headerName of ["content-type", "host", "x-amz-date", "x-amz-security-token"]) {
        const v = args.headers.find((h) => h.name.toLowerCase() === headerName);
        if (v != null) {
          headers[headerName] = v.value;
        }
      }

      const signature = aws4.sign(
        {
          host: url.host,
          method: args.method,
          path: url.pathname + (url.search || ""),
          service: String(values.service || "sts"),
          region: values.region ? String(values.region) : undefined,
          headers,
          body: args.body ?? undefined,
          doNotEncodePath: true,
        },
        {
          accessKeyId,
          secretAccessKey,
          sessionToken,
        },
      );

      if (signature.headers == null) {
        return {};
      }

      return {
        setHeaders: Object.entries(signature.headers)
          .filter(([name]) => name !== "content-type") // Don't add this because we already have it
          .map(([name, value]) => ({ name, value: String(value || "") })),
      };
    },
  },
};
