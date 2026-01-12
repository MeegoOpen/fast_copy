import request, { limitPost } from "./request";

export interface ResponseWrap<D> {
  err_code: number;
  err_msg: string;
  data?: D;
  error?: {
    id: number;
    localizedMessage: {
      locale: string;
      message: string;
    };
  };
}



export interface FieldOptionItem {
  children?: FieldOptionItem[] | null;
  label: string;
  value: string;
  work_item_type_key?: string;
}

export interface FieldItem {
  compound_fields: FieldItem[] | null;
  field_alias: string;
  field_key: string;
  field_name: string;
  field_type_key: string;
  is_custom_field: boolean;
  is_obsoleted: boolean;
  options: FieldOptionItem[];
  relation_id: string;
  value_generate_mode: string;
  work_item_scopes: any;
}
// 获取字段列表
export function getFieldsListNew(params: {
  project_key: string;
  work_item_type_key: string;
}) {
  return request.post<unknown, ResponseWrap<FieldItem[]>>(
    `/open_api/${params.project_key}/field/all`,
    {
      work_item_type_key: params.work_item_type_key,
    }
  );
}

export type CompoundValues = { field_key: string; field_value: any }[][];

interface IParam {
  projectKey: string;
  workItemType: string;
  workItemId: number;
  updateFields: [
    {
      field_key: string;
      field_value: CompoundValues;
    }
  ];
}

export interface FieldValuePair {
  field_key: string;
  field_value: any;
}

export interface CreateCaseParams {
  rowNumber: number;
  name: string;
  field_value_pairs: FieldValuePair[];
}

export function createWorkItem(params: {
  spaceId: string;
  workItemTypeKey: string;
  templateId: number;
  userKey: string;
  name: string;
  fields: FieldValuePair[];
}): Promise<{
  fetchError?: any;
  data?: number;
  err_msg?: string;
  logid?: string;
  err_code?: number;
}> {
  const { spaceId, workItemTypeKey, templateId, userKey, name, fields } =
    params;
  return new Promise(async (resolve) => {
    request
      .post(`/open_api/${spaceId}/work_item/create`, {
        work_item_type_key: workItemTypeKey,
        field_value_pairs: fields,
        template_id: templateId,
        name,
      })
      .then((res) => {
        resolve(res);
      })
      .catch((err) => {
        console.log(err);
        resolve({ fetchError: true });
      });
  });
}

interface WorkItemDetailReq {
  project_key: string;
  work_item_type_key: string;
  work_item_ids: number[];
  expand?: {
    need_workflow: boolean; // 是否返回工作流信息
    need_multi_text: boolean; // 是否返回富文本
    need_user_detail: boolean; // 是否返回用户详情
    need_sub_task_parent: boolean; // 是否返回子任务相关信息
    relation_fields_detail: boolean; // 是否返回关联字段详情
  };
}
interface IRes {
  data: {
    field_value: string;
    field_key: string;
  };
}

// 获取工作流详情
export const getWorkItemFieldDetail = async (params: WorkItemDetailReq) =>
  limitPost<unknown, ResponseWrap<IRes>>(
    `/open_api/${params.project_key}/work_item/${params.work_item_type_key}/query`,
    {
      work_item_ids: params.work_item_ids,
      expand: params.expand,
    }
  )
    .then((res) => {
      if (res?.err_code === 0) {
        return res?.data;
      }
    })
    .catch((err) => {
      return {};
    });
