## 飞书项目一键复制插件

该插件实现了一键复制工作项数据到其他工作项的功能，可以用于跨空间复制，需求转缺陷等场景。

proxy_only 是使用golang gin框架实现的后端代理服务，用于为前端提供openapi的调用代理

fast_copy_fe 是插件前端源码，插件开发入门参考：https://project.feishu.cn/b/helpcenter/1p8d7djs/49k1ojm9

插件功能
1. 支持将A空间工作项复制到任意其他空间的任意工作项
2. 支持：单选/多选、文本/富文本、日期、人员、排期、角色、关联字段的复制
3. 复制支持预览页，文本字段类型可配置在预览页进行修改

```
配置示意，该配置需要存到源工作项对接标识为“copy_plugin_config”的多行文本字段中，此处本插件实现是为了不依赖后端存储，实际应用时，建议将配置存到后端，并为插件增加配置页面。
{
    "target_project_key": "xxx", //目标空间key
    "target_wi_type_key": "story",
    "target_template_id": 460035,
    "copied_fields_alias": [//复制的字段列表，通过字段对接标识进行字段映射
        {
            "field_alias": "name",
            "field_config": {
                "show_in_new_page": true, //是否在预览页进行展示
                "editable": true //是否支持在预览页进行二次编辑，当前插件仅文本字段支持该配置
            }
        },

        {
            "field_alias": "description",
            "field_config": {
                "show_in_new_page": true,
                "editable": false
            }
        },
               {
            "field_alias": "shorttest",
            "field_config": {
                "show_in_new_page": true,
                "editable": false
            }
        },
        {
            "field_alias": "longtext",
            "field_config": {
                "show_in_new_page": true,
                "editable": false
            }
        },
        {
            "field_alias": "RD",
            "field_config": {
                "show_in_new_page": true,
                "editable": true
            }
        }
    ],
    "related_fields_alias": [//目标空间的关联工作项字段配置，用于存储源工作项id，便于进行追溯，使用该字段配置时，请提前做好字段数据范围的配置
        "relatedselect"
    ]
}
```

示意
![20260112171651_rec_](https://github.com/user-attachments/assets/f8e34344-5111-42b7-94ae-a6719b2ff7ce)
