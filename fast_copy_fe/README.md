# fast_copy_fe

用于 Meego/飞书项目（project.feishu.cn）的控件插件：在工作项详情中读取当前工作项里的配置与字段值，按配置将字段复制到目标空间/目标工作项类型，并创建一条新的目标工作项。

插件配置来自“对接标识”为 `copy_plugin_config` 的字段值。下文会围绕该字段的配置格式与含义展开，确保读者仅通过本文即可完成配置。

## 前置配置

### 1) 插件基础配置（plugin_id 等）

基础配置位于 plugin.config.json：

- `pluginId`：插件 `plugin_id`，在平台侧创建插件后获取并填写。
- `pluginSecret`：插件密钥（如本地调试/发布流程需要），在平台侧获取并填写。
- `siteDomain`：目标站点域名，默认 `https://project.feishu.cn`。
- `apiHostPrefix`：后端请求前缀。本项目的所有 OpenAPI 请求会以 `apiHostPrefix + /open_api/...` 的形式发出（见 request.ts）。本地开发通常需要一个可用的代理/转发服务，例如示例值 `http://localhost:8081/proxy`。
- `resources`：资源入口配置。本项目当前资源 `control_click_copy` 的入口为 src/features/control_click_copy/index.tsx。

### 2) 目标空间权限与安装

插件会在“源工作项”所在空间运行，但需要读取“目标空间/目标工作项类型”的字段定义并在目标空间创建工作项：

- 如果是跨空间复制，源空间与目标空间都需要安装该插件。
- 当前登录用户需要具备目标空间的读取字段与创建工作项的权限。插件申请的权限如下：
    - 获取工作项实例信息
    - 更新工作项实例数据
    - 获取空间下的基础配置

## `copy_plugin_config` 配置说明（重点）

### 配置读取方式

插件在源工作项类型的字段列表中找到 `field_alias === "copy_plugin_config"` 的字段，拿到该字段的 `field_key`，再从当前工作项读取字段值并做 JSON 解析（见 App.tsx）：

- 字段“对接标识”必须为 `copy_plugin_config`
- 字段值必须是可被 `JSON.parse` 解析的 JSON 字符串（建议使用“文本”类字段存储）
- 解析失败或字段为空，会提示“未检测到配置，请根据手册进行配置”

### 字段创建建议

在“源空间”的“源工作项类型”中新增一个自定义字段：

- 对接标识（field_alias）：`copy_plugin_config`
- 字段类型：建议使用可直接存储纯文本的字段（保证读取到的是字符串，且内容是合法 JSON）
- 字段值：填入本文提供的 JSON 配置（可设置为默认值，避免每条工作项重复配置）

### 配置 JSON 总览

`copy_plugin_config` 字段值期望为一个 JSON 对象，结构如下：

```json
{
  "target_project_key": "目标空间ID/Key",
  "target_wi_type_key": "目标工作项类型Key",
  "target_template_id": 0,
  "copied_fields_alias": [
    {
      "field_alias": "name",
      "field_config": {
        "show_in_new_page": true
      }
    }
  ],
  "filtered_fields_alias": ["field_alias_to_exclude"],
  "related_fields_alias": ["relation_field_alias_in_target"]
}
```

下面逐项解释每个字段的含义、必填性与注意点。

### 1) `target_project_key`（必填）

目标空间的标识（空间 ID/Key）。

插件会用它去：

- 拉取目标工作项类型的字段列表（`/open_api/{target_project_key}/field/all`）
- 在目标空间创建工作项（`/open_api/{target_project_key}/work_item/create`）

### 2) `target_wi_type_key`（必填）

目标工作项类型的 Key（即 work item type key）。

插件会用它去：

- 拉取目标工作项类型字段列表（作为字段匹配与创建字段的依据）
- 创建目标工作项（`work_item_type_key`）

### 3) `target_template_id`（必填）

目标工作项创建所使用的模板 ID（数字）。

插件不会自动推断模板 ID；如果填写错误，创建会失败或字段默认值不符合预期。请以目标空间/目标工作项类型的模板配置为准获取对应 `template_id`。

### 4) `copied_fields_alias`（可选，但推荐配置）

“字段复制白名单 + 顺序配置”。当 `copied_fields_alias` 有值时：

- 仅复制 `copied_fields_alias` 中列出的字段（按字段 `field_alias` 匹配）
- 插件展示与排序也会按该数组的顺序进行
- 数组元素必须是对象，并且至少包含 `field_alias` 字段，否则会提示“请检查配置 copied_fields_alais 是否符合规范”

数组元素结构：

- `field_alias`：字段对接标识。对于普通字段，这是“字段对接标识”；对于“角色字段复制”，这里需要填写“目标空间的角色 id”（见下文）。
- `field_config.show_in_new_page`：是否在插件页面中展示该字段（控制展示/可编辑性）。如果设置为 `false`，字段不会在页面展示，但仍会参与创建请求（提交当前计算出的值）。

示例（复制并展示/可编辑两个字段）：

```json
{
  "target_project_key": "spc_xxx",
  "target_wi_type_key": "story",
  "target_template_id": 123,
  "copied_fields_alias": [
    { "field_alias": "name" },
    { "field_alias": "description", "field_config": { "show_in_new_page": true } }
  ]
}
```

#### 4.1) 角色字段（`role_owners`）的复制方式

`role_owners` 属于特殊字段：插件会读取目标工作项类型的角色列表，并将源工作项里的角色负责人映射到目标空间的角色上。

是否复制 `role_owners` 取决于 `copied_fields_alias` 是否包含“至少一个目标角色 id”（见 [App.tsx](file:///Users/bytedance/meego_plugin/fast_copy/fast_copy_fe/src/features/control_click_copy/App.tsx#L483-L514)）。因此，如果你需要复制角色负责人，请把目标空间的角色 id 作为 `field_alias` 写入白名单：

```json
{
  "target_project_key": "spc_xxx",
  "target_wi_type_key": "story",
  "target_template_id": 123,
  "copied_fields_alias": [
    { "field_alias": "name" },
    { "field_alias": "role_id_1" },
    { "field_alias": "role_id_2" }
  ]
}
```

### 5) `filtered_fields_alias`（可选）

“字段复制黑名单”。仅当 `copied_fields_alias` 为空或未配置时生效：

- 插件会尝试复制源/目标都存在且 `field_alias` 相同的字段
- 同时排除 `filtered_fields_alias` 中列出的字段（按 `field_alias`）

示例（不配白名单，改用黑名单排除某些字段）：

```json
{
  "target_project_key": "spc_xxx",
  "target_wi_type_key": "story",
  "target_template_id": 123,
  "filtered_fields_alias": ["copy_plugin_config", "some_sensitive_field"]
}
```

### 6) `related_fields_alias`（可选）

用于“创建目标工作项时自动回填关联字段”。

配置为一个数组，但当前仅使用第一个元素 `related_fields_alias[0]`：

- 在目标工作项类型字段中找到 `field_alias === related_fields_alias[0]` 的字段
- 将该字段的 `field_value` 设置为当前源工作项的 `work_item_id`（见 App.tsx）

该配置适合目标侧有“关联到源工作项”的关联字段场景；请确保目标字段的关联类型与回填的 id 兼容。

## 字段复制规则（理解配置时很关键）

即便在配置中列出了字段，也只有满足以下条件的字段才会被纳入复制/创建请求（见 App.tsx）：

- 源字段与目标字段必须使用相同的 `field_alias`（插件用 `field_alias` 做匹配）
- 必须是支持的字段类型（`field_type_key`）
- 必须不是系统不可编辑字段（`field_key` 在内置黑名单里）
- `copy_plugin_config` 字段本身不会被复制

当前支持的字段类型列表见 App.tsx（如：单选/多选、文本/富文本、日期、人员、排期、布尔、业务枚举、角色、关联字段等）。

### 选项类字段的匹配方式

对 `select/radio/tree_select/multi_select/...` 等选项类字段，插件不是直接复用 value，而是按“选项 label”做匹配映射到目标空间的 value（见 App.tsx）。

因此，源/目标空间中对应字段的选项 label 需要保持一致，否则可能出现映射不到值、创建时字段为空的情况。

## 常见问题排查

- 提示“未检测到配置”：检查源工作项是否存在 `copy_plugin_config` 字段；字段值是否为合法 JSON 字符串。
- 提示“请检查目标空间是否已安装该插件或是否缺少相关权限”：检查目标空间是否安装插件、当前用户是否有读取字段与创建权限。
- 提示“请检查配置 copied_fields_alais 是否符合规范”：检查 `copied_fields_alias` 是否为对象数组，且每项包含 `field_alias`。
