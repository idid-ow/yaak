import type { PluginDefinition } from "@yaakapp/api";
import type { CallHttpAuthenticationRequest } from "@yaakapp-internal/plugins";

export const plugin: PluginDefinition = {
  authentication: {
    name: "bearer",
    label: "Bearer 令牌",
    shortLabel: "Bearer",
    args: [
      {
        type: "text",
        name: "token",
        label: "令牌",
        optional: true,
        password: true,
      },
      {
        type: "text",
        name: "prefix",
        label: "前缀",
        optional: true,
        placeholder: "",
        defaultValue: "Bearer",
        description: "Authorization 请求头的前缀，格式为「前缀 令牌」。",
      },
    ],
    async onApply(_ctx, { values }) {
      return { setHeaders: [generateAuthorizationHeader(values)] };
    },
  },
};

function generateAuthorizationHeader(values: CallHttpAuthenticationRequest["values"]) {
  const token = String(values.token || "").trim();
  const prefix = String(values.prefix || "").trim();
  const value = `${prefix} ${token}`.trim();
  return { name: "Authorization", value };
}
