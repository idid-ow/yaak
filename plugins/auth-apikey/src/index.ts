import type { PluginDefinition } from "@yaakapp/api";

export const plugin: PluginDefinition = {
  authentication: {
    name: "apikey",
    label: "API 密钥",
    shortLabel: "API 密钥",
    args: [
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
        type: "text",
        name: "key",
        label: "键",
        dynamic: (_ctx, { values }) => {
          return values.location === "query"
            ? {
                label: "参数名称",
                description: "要添加到请求中的查询参数名称",
              }
            : {
                label: "请求头名称",
                description: "要添加到请求中的头字段名称",
              };
        },
      },
      {
        type: "text",
        name: "value",
        label: "API 密钥",
        optional: true,
        password: true,
      },
    ],
    async onApply(_ctx, { values }) {
      const key = String(values.key ?? "");
      const value = String(values.value ?? "");
      const location = String(values.location);

      if (location === "query") {
        return { setQueryParameters: [{ name: key, value }] };
      }
      return { setHeaders: [{ name: key, value }] };
    },
  },
};
