import type { PluginDefinition } from "@yaakapp/api";

export const plugin: PluginDefinition = {
  authentication: {
    name: "basic",
    label: "Basic 认证",
    shortLabel: "Basic",
    args: [
      {
        type: "text",
        name: "username",
        label: "用户名",
        optional: true,
      },
      {
        type: "text",
        name: "password",
        label: "密码",
        optional: true,
        password: true,
      },
    ],
    async onApply(_ctx, { values }) {
      const username = values.username ?? "";
      const password = values.password ?? "";
      const value = `Basic ${Buffer.from(`${username}:${password}`).toString("base64")}`;
      return { setHeaders: [{ name: "Authorization", value }] };
    },
  },
};
