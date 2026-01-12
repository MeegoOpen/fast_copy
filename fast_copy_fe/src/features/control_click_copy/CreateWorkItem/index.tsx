import React, { useState } from 'react';
import { Button, Toast } from '@douyinfe/semi-ui';
import { createWorkItem } from '../../../api/services';
import sdk from '../../../utils/sdk';

const CreateWorkItemCom = (props) => {
  const {
    target_project_key,
    target_wi_type_key,
    target_template_id,
    createFieldsNew,
    onfinally,
  } = props;
  const [buttonLoading, setButtonLoading] = useState(false);

  const requestCreate = async ({
    target_project_key,
    target_wi_type_key,
    target_template_id,
    name,
    createFields,
  }) => {
    Toast.success('项目已启动')
    const { loginUser } = await sdk.Context.load();
    createWorkItem({
      spaceId: target_project_key,
      workItemTypeKey: target_wi_type_key,
      templateId: target_template_id,
      userKey: loginUser?.id,
      name: name ?? '-',
      fields: createFields,
    })
      .then(async (res) => {
        if (res.err_code === 0) {
          const space = await sdk.Space.load(target_project_key);
          const apiName =
            space.allWorkObjectList.find(
              (item) => item.id === target_wi_type_key || '',
            )?.apiName || '';
          const url = new URL(await sdk.navigation.getHref());
          sdk.navigation.open(
            `${url.origin}/${space.simpleName}/${apiName}/detail/${res.data}`,
            '_blank',
          );
        } else {
          Toast.error('创建失败');
        }
        setButtonLoading(false);
      })
      .catch((err) => {
        console.error('createWorkItemErr', err);
        setButtonLoading(false);
      }).finally(() => {
        onfinally?.();
      });
  };
  return (
    <Button
      style={{
        alignSelf: 'end',
        width: 'max-content',
        backgroundColor: '#005BAC',
        cursor: 'pointer',
        position: 'absolute',
        bottom: 12,
      }}
      theme="solid"
      loading={buttonLoading}
      onClick={() => {
        setButtonLoading(true);
        requestCreate({
          target_project_key,
          target_wi_type_key,
          target_template_id,
          name: createFieldsNew.find((i) => i.field_key === 'name')
            ?.field_value,
          createFields: createFieldsNew
            .filter((i) => i.field_key !== 'name')
            .map((i) => ({
              field_key: i.field_key,
              field_value: i.field_value,
            })),
        });
      }}
    >
      确认
    </Button>
  );
};
export default CreateWorkItemCom;
