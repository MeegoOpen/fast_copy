
import React, { useEffect, useState, useCallback } from 'react';
import { Button, Spin, Modal, Skeleton } from '@douyinfe/semi-ui';
import sdk from '../../utils/sdk';
import { getFieldsListNew, getWorkItemFieldDetail } from '../../api/services';
import Preview from './Preview';
import CreateWorkItemCom from './CreateWorkItem';
import { getMapByLists } from '../../utils';
import './index.css';


function generateFieldValueBusiness(a, b) {
  const bMap = getMapByLists(b.options);
  // 辅助函数：在options数组中通过value查找label
  function findLabelByValue(options, value) {
    if (!options || !value) return null;

    for (const option of options) {
      if (option.value === value) {
        return option.label;
      }

      // 递归查找子选项
      if (option.chidlren) {
        const childLabel = findLabelByValue(option.chidlren, value);
        if (childLabel) return childLabel;
      }
    }

    return null;
  }

  // 辅助函数：在b的options中通过label查找value
  function findValueByLabel(options, label) {
    if (!options || !label) return null;
    // const display = itemParent
    // ? `${itemParent.display || itemParent.label}/${item.label}`
    // : item.label;
    for (const option of options) {
      if (option.label === label) {
        return {
          value: option.value,
          label: bMap?.[option.value].display ?? label,
        };
      }

      // 递归查找子选项
      if (option.chidlren) {
        const childValue = findValueByLabel(option.chidlren, label);
        if (childValue) return childValue;
      }
    }

    return null;
  }

  // 主逻辑
  // 1. 从a的options中查找field_value对应的label
  const label = findLabelByValue(a.options, a.field_value);

  if (!label) {
    return null; // 未找到匹配的label
  }

  // 2. 在b的options中查找相同label对应的value
  return findValueByLabel(b.options, label);
}

function generateMatchedArray(arrA, arrB, flag = 'field_alias') {
  if (flag === 'field_alias') {
    // 过滤掉数组a中field_alias为空的项，并提取field_alias值
    const validAliases = arrA
      .filter((item) => item.field_alias.trim() !== '')
      .map((item) => item.field_alias);
    // 使用Set存储有效field_alias值
    const aliasSet = new Set(validAliases);
    // 过滤数组b，只保留field_alias有效且存在于数组a中的对象
    return arrB.filter(
      (item) =>
        item.field_alias.trim() !== '' && aliasSet.has(item.field_alias),
    );
  } else {
    const validKeys = arrA
      .filter(
        (item) =>
          item.field_alias.trim() !== '' && item.field_type_key.trim() !== '',
      )
      .map((item) => `${item.field_alias}|${item.field_type_key}`);
    // 使用Set存储有效组合键
    const keySet = new Set(validKeys);
    // 过滤数组b，只保留组合键有效且存在于数组a中的对象
    return arrB.filter((item) => {
      const alias = item.field_alias.trim();
      const typeKey = item.field_type_key.trim();

      return (
        alias !== '' && typeKey !== '' && keySet.has(`${alias}|${typeKey}`)
      );
    });
  }
}

function generateFieldValue(a, b) {
  // 辅助函数：在options数组中查找匹配label的选项
  function findOptionByLabel(options, label) {
    return options?.find((option) => option.label === label) || null;
  }
  // 递归处理函数 - 处理单个field_value对象
  function processFieldValue(aValue, bItem) {
    if (!aValue || !bItem) return null;
    // 查找b中与a当前值label匹配的选项
    const bOption = findOptionByLabel(bItem.options, aValue.label);
    if (!bOption) return null;
    // 创建新的field_value对象
    const result: {
      label: string;
      value: string;
      children?: any;
    } = {
      label: bOption.label,
      value: bOption.value,
    };
    // 处理子选项（如果存在）
    if (aValue.children && bOption.children) {
      if (Array.isArray(aValue.children)) {
        // 处理children为数组的情况
        result.children = aValue.children
          .map((child) =>
            processFieldValue(child, { options: bOption.children }),
          )
          .filter(Boolean); // 过滤掉null值
      } else {
        // 处理children为对象的情况
        result.children = processFieldValue(aValue.children, {
          options: bOption.children,
        });
      }
    }
    return result;
  }
  // 处理field_value数组
  function processFieldValueArray(aValues, bItem) {
    if (!Array.isArray(aValues) || aValues.length === 0) return [];

    return aValues
      .map((aValue) => processFieldValue(aValue, bItem))
      .filter(Boolean); // 过滤掉null值
  }
  // 主逻辑
  const aItem = a[0];
  const bItem = b.find((item) => item.field_alias === aItem?.field_alias);

  // 根据field_value类型选择处理方式
  if (Array.isArray(aItem?.field_value)) {
    return processFieldValueArray(aItem.field_value, bItem);
  } else {
    return processFieldValue(aItem?.field_value, bItem);
  }
}

export const UNEDITABLE_WORKOBJECT_FIELD_KEY = [
  'work_item_id', // 工作项 id
  'work_item_type_key', // 工作项
  'finish_time', // 完成时间
  'owner', // 创建者
  'owned_project', // 所属空间
  'sub_stage', // 需求状态
  'start_time', // 提出时间
  'work_item_status', // 需求状态
  'archiving_date', // 归档日期
  'archiving_status', // 是否归档
  'current_status_operator', // 当前负责人，当前处理人
  'updated_by', // 更新人
  'updated_at', // 更新时间
  'current_status_operator_role', // 当前状态授权角色
  'issue_reporter', // 报告人
  'issue_operator', // 经办人
  'abort_reason', // 终止原因
  'abort_detail', // 补充终止原因
  'auto_number',
  'approval_mgt_info', // 变更明细
];

export const UNEDITABLE_WORKOBJECT_FIELD_KEY_V2 = [
  ...UNEDITABLE_WORKOBJECT_FIELD_KEY,
  'is_frozen', // 是否冻结
  'planning_version', // 规划版本
  'actual_online_version', // 实际上线版本
  'planning_sprint', // 规划迭代
  'template',
];

export const AVAILABLE_WORKOBJECT_FIELD_TYPE_KEY = [
  'tree_select',
  'select',
  'radio',
  'tree_multi_select',
  'multi_select',
  'number',
  'text',
  'multi_text',
  'link',
  'date',
  'user',
  'multi_user',
  'schedule',
  'bool',
  'business',
  'role_owners',
  'work_item_related_select',
  'work_item_related_multi_select',
];

const App: React.FC = () => {
  const [loading, setLoading] = useState(true);
  const [ctx, setCtx] = useState<any>();
  const [res, setRes] = useState<any[]>([]);
  const [isProcessing, setIsProcessing] = useState(false);
  const [errorText, setErrorText] = useState<string>('');
  const [wi, setWi] = useState();
  const [roleList, setRoleList] = useState([]);
  const [createFieldsNew, setCreateFieldsNew] = useState<any>([]);
  const [copied_fields_alias, setcopied_fields_alias] = useState('');
  const [relation_fields_detail, setrelation_fields_detail] = useState('');
  const [target_project_key, settarget_project_key] = useState('');
  const [target_wi_type_key, settarget_wi_type_key] = useState('');
  const [target_template_id, settarget_template_id] = useState('');
  const [allField, setallField] = useState([]);

  useEffect(() => {
    window.JSSDK.control.getContext().then(async (ctx) => {
      setCtx(ctx);
    });
  }, []);

  useEffect(() => {
    if (!ctx?.workObjectId) {
      return;
    }
    setLoading(true);
    getFieldsListNew({
      project_key: ctx.spaceId,
      work_item_type_key: ctx.workObjectId,
    }).then(res => {
      if (res.err_code === 0) {
        copyDetail(ctx, res.data);
      }
    }).finally(() => {
      setLoading(true);
    });
  }, [ctx?.workItemId]);



  // 当前实例人员、角色字段
  const getFields = async () => {
    const fieldKeys = allField.filter(
      (i) =>
        ['user', 'multi_user'].includes(i.field_type_key) ||
        i.field_key === 'role_owners',
    );
    return await Promise.all(
      fieldKeys.map(async (k) => {
        if (k.field_key === 'role_owners') {
          return {
            field_key: k.field_key,
            field_value: await wi.getFieldValue(k.field_key),
            field_options: roleList,
          };
        }
        return {
          field_key: k.field_key,
          field_value: await wi.getFieldValue(k.field_key),
        };
      }),
    );
  };

  const copyDetail = (ctx: { spaceId, workObjectId, workItemId }, list) => {
    const { spaceId: project, workObjectId: work_item_type_key, workItemId: work_item_id } = ctx;
    const targetFieldText = list?.find(
      (item) => item.field_alias === 'copy_plugin_config',
    )?.field_key;
    sdk.WorkItem.load({
      spaceId: project,
      workObjectId: work_item_type_key,
      workItemId: work_item_id,
    }).then(async wi => {
      setWi(wi);
      let targetText = await wi.getFieldValue(targetFieldText);
      try {
        targetText = JSON.parse(targetText);
      } catch (err) {
        console.error('err', err);
        targetText = '';
      }
      if (targetText) {
        const {
          target_project_key,
          target_wi_type_key,
          target_template_id,
          copied_fields_alias = [],
          filtered_fields_alias,
          related_fields_alias,
        } = targetText;
        setcopied_fields_alias(copied_fields_alias);
        settarget_project_key(target_project_key);
        settarget_wi_type_key(target_wi_type_key);
        settarget_template_id(target_template_id);
        getFieldsListNew({
          project_key: target_project_key,
          work_item_type_key: target_wi_type_key,
        }).then(async (targetRes) => {
          if (targetRes.err_code === 0) {
            try {
              const wo = await sdk.WorkObject.load({
                spaceId: target_project_key,
                workObjectId: target_wi_type_key,
              });
              const roleList = await wo.getRoleList();
              setRoleList(roleList);
              const coptField = generateMatchedArray(list, targetRes.data);
              getWorkItemFieldDetail({
                project_key: project,
                work_item_type_key: work_item_type_key,
                work_item_ids: [work_item_id],
                expand: {
                  need_workflow: false, // 是否返回工作流信息
                  need_multi_text: true, // 是否返回富文本
                  need_user_detail: false, // 是否返回用户详情
                  need_sub_task_parent: false, // 是否返回子任务相关信息
                  relation_fields_detail: true, // 是否返回关联字段详情
                },
              }).then(async fieldRes => {
                const createFields: {
                  field_key: string;
                  field_value: any;
                  current_field_key?: string;
                  field_alias?: string;
                  leftlabel?: string;
                  rightlabel?: string;
                  field_type?: string;
                }[] = [];
                const relation_fields_detail =
                  fieldRes?.[0].relation_fields_detail;
                setrelation_fields_detail(relation_fields_detail);

                const multiTexts = fieldRes?.[0].multi_texts;
                const allField = fieldRes?.[0].fields;
                setallField(allField);
                if (!allField.map(item => item.field_key).includes('name')) {
                  allField.push({
                    field_alias: 'name',
                    field_key: 'name',
                    field_type_key: 'text',
                    field_value: fieldRes?.[0]?.name,
                  });
                }
                allField.forEach((field) => {
                  const _item = coptField?.find((item) => {
                    if (copied_fields_alias?.length) {
                      return (
                        item.field_alias === field.field_alias &&
                        copied_fields_alias
                          .map((i) => i.field_alias)
                          .includes(field.field_alias) &&
                        field.field_alias !== 'copy_plugin_config' &&
                        AVAILABLE_WORKOBJECT_FIELD_TYPE_KEY.includes(
                          field.field_type_key,
                        ) &&
                        !UNEDITABLE_WORKOBJECT_FIELD_KEY_V2.includes(
                          field.field_key,
                        )
                      );
                    }
                    if (filtered_fields_alias?.length) {
                      return (
                        item.field_alias === field.field_alias &&
                        !filtered_fields_alias.includes(field.field_alias) &&
                        field.field_alias !== 'copy_plugin_config' &&
                        AVAILABLE_WORKOBJECT_FIELD_TYPE_KEY.includes(
                          field.field_type_key,
                        ) &&
                        !UNEDITABLE_WORKOBJECT_FIELD_KEY_V2.includes(
                          field.field_key,
                        )
                      );
                    }
                    return (
                      item.field_alias === field.field_alias &&
                      field.field_alias !== 'copy_plugin_config' &&
                      AVAILABLE_WORKOBJECT_FIELD_TYPE_KEY.includes(
                        field.field_type_key,
                      ) &&
                      !UNEDITABLE_WORKOBJECT_FIELD_KEY_V2.includes(
                        field.field_key,
                      )
                    );
                  });
                  if (_item) {
                    if (
                      [
                        'tree_select',
                        'select',
                        'radio',
                        'tree_multi_select',
                        'multi_select',
                      ].includes(field.field_type_key)
                    ) {
                      const A = [
                        {
                          field_alias: field.field_alias,
                          options:
                            res?.find((i) => i.field_key === field.field_key)
                              ?.options ?? [],
                          field_value: field.field_value,
                        },
                      ];
                      const B = [
                        {
                          field_alias: field.field_alias,
                          options:
                            targetRes?.data?.find(
                              (i) => i.field_key === _item.field_key,
                            )?.options ?? [],
                        },
                      ];

                      const C = generateFieldValue(A, B);
                      createFields.push({
                        field_key: _item.field_key,
                        field_value: C,
                        current_field_key: field.field_key,
                        field_alias: _item.field_alias,
                        leftlabel: _item.field_name,
                        rightlabel: Array.isArray(C)
                          ? C.map((i) => i?.label).join('，')
                          : C?.label,
                        field_type: _item.field_type_key,
                      });
                    } else if (['business'].includes(field.field_type_key)) {
                      const a = {
                        options: res?.find(
                          (i) => i.field_key === field.field_key,
                        )?.options,
                        field_value: field.field_value,
                      };
                      const b = {
                        options: targetRes?.data?.find(
                          (i) => i.field_key === _item.field_key,
                        )?.options,
                      };
                      const c = generateFieldValueBusiness(a, b);
                      createFields.push({
                        field_key: _item.field_key,
                        field_value: c?.value,
                        current_field_key: field.field_key,
                        field_alias: _item.field_alias,
                        leftlabel: _item.field_name,
                        rightlabel: c?.label,
                        field_type: _item.field_type_key,
                      });
                    } else {
                      let rightlabel =
                        multiTexts?.find(
                          (item) => item.field_key === _item.field_key,
                        )?.field_value?.doc_html ?? field.field_value;
                      createFields.push({
                        field_key: _item.field_key,
                        field_value:
                          multiTexts?.find(
                            (item) => item.field_key === _item.field_key,
                          )?.field_value ?? field.field_value,
                        current_field_key: field.field_key,
                        field_alias: _item.field_alias,
                        leftlabel: _item.field_name,
                        rightlabel: rightlabel,
                        field_type: _item.field_type_key,
                      });
                    }
                  }
                  // 角色
                  if (field.field_key === 'role_owners') {
                    const roleitems: { owners: string[]; role: string }[] =
                      [];
                    // const roleLists = await wi.getFieldValue(
                    //   field.field_key,
                    // );
                    const fieldOwners = field.field_value;
                    roleList.forEach((role) => {
                      const _owners = fieldOwners?.find((item) =>
                        [role.name, role.id].includes(item.role),
                      );
                      if (_owners) {
                        roleitems.push({
                          owners: _owners.owners,
                          role: role.id,
                        });
                      }
                    });

                    if (
                      copied_fields_alias?.find((i) =>
                        roleitems?.map((i) => i.role).includes(i.field_alias),
                      )
                    ) {
                      createFields.push({
                        field_key: field.field_key,
                        field_value: roleitems,
                        field_type: field.field_type_key,
                        leftlabel: '角色',
                      });
                    }
                  }
                });
                if (copied_fields_alias.some(obj => obj.hasOwnProperty('field_alias'))) {

                  const sortList = copied_fields_alias?.map(
                    (i) => i.field_alias,
                  );
                  // 处理角色类型的特殊情况，提取role作为排序依据
                  const getSortKey = (item) => {
                    if (
                      item.field_type === 'role_owners' &&
                      item.field_value.length > 0
                    ) {
                      return item.field_value[0].role;
                    }
                    return item.field_alias;
                  };

                  // 创建排序映射表，确定每个key的优先级
                  const sortMap = {};
                  sortList.forEach((key, index) => {
                    sortMap[key] = index;
                  });
                  // 排序数组
                  let _createFieldsNew = [...createFields].sort((a, b) => {
                    const keyA = getSortKey(a);
                    const keyB = getSortKey(b);
                    return sortMap[keyA] - sortMap[keyB];
                  });
                  if (related_fields_alias?.[0]) {
                    const relatedItem = targetRes.data?.find(
                      (i) => i.field_alias === related_fields_alias[0],
                    );
                    if (relatedItem) {
                      _createFieldsNew.push({
                        field_key: relatedItem.field_key,
                        field_value: work_item_id,
                      });
                    }
                  }
                  setCreateFieldsNew(_createFieldsNew);
                } else {
                  setErrorText('请检查配置copied_fields_alais是否符合规范')
                }
              }).catch((err) => {
                console.error('err', err);
                setErrorText('请检查是否有目标空间的权限')
              }).finally(() => {
                setLoading(false)
              });
            } catch (err) {
              console.error('err2', err);
              setErrorText('请检查是否有目标空间的权限')
            }
          } else {
            setErrorText('请检查目标空间是否已安装该插件或是否缺少相关权限')
          }
        })
      } else {
        setErrorText('未检测到配置，请根据手册进行配置')
      }
    })
  }

  return (
    <Modal
      closable={false}
      visible={true}
      motion={false}
      fullScreen
      header={null}
      title="项目配置"
      footer={null}
    >
      <Skeleton style={{ width: '100%', marginTop: 24 }} placeholder={<Skeleton.Paragraph rows={6} />} loading={loading}>
        <div
          style={{
            display: 'flex',
            flexDirection: 'column',
            marginTop: 36,
            paddingBottom: 24,
          }}
          className="preview-form"
        >
          {errorText}
          <Preview
            groups={createFieldsNew}
            onChange={(newField) => {
              setCreateFieldsNew([...newField])
            }}
            getFieldsList={getFields}
            copied_fields_alias={copied_fields_alias}
            relation_fields_detail={relation_fields_detail}
          />
          <CreateWorkItemCom
            target_project_key={target_project_key}
            target_wi_type_key={target_wi_type_key}
            target_template_id={target_template_id}
            createFieldsNew={createFieldsNew}
            onfinally={() => {
              setIsProcessing(false);
            }}
          />
        </div>
      </Skeleton>
    </Modal>
  );
}

export default App;
