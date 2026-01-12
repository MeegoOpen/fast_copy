import React, { useEffect, useState } from 'react';
import moment from 'moment';
import './index.less';
import {
	Row,
	Col,
	Form,
	Tooltip,
} from '@douyinfe/semi-ui';
import { IconInfoCircle } from '@douyinfe/semi-icons';
import sdk from '../../../utils/sdk';
import './rich_text_preview.css';

const Preview = ({
	groups,
	onChange,
	getFieldsList,
	copied_fields_alias,
	relation_fields_detail,
}: {
	groups: any[];
	onChange: (values: any) => void;
	getFieldsList: () => Promise<any>;
	copied_fields_alias: any[];
	relation_fields_detail: {
		field_key: string;
		detail: {
			project_key: string;
			story_id: number;
			work_item_type_key: string;
		}[];
	}[];
}) => {
	const [userData, setUserData] = useState<
		{
			field_key: string;
			field_value: any;
			current_field_key?: string;
			leftlabel?: string;
			rightlabel?: string;
			field_type?: string;
			field_options?: any;
		}[]
	>([]);
	const [formApi, setFormApi] = useState<any>();
	const [relationFieldsName, setRelationFieldsName] = useState<
		Record<string, string[]>
	>({});

	useEffect(() => {
		if (typeof getFieldsList !== 'function') {
			return;
		}
		getFieldsList().then((res) => {
			setUserData(res);
		});
	}, [getFieldsList]);

	useEffect(() => {
		if (!relation_fields_detail || !relation_fields_detail.length) {
			return;
		}

		function asyncOperation(item) {
			return new Promise(async (resolve) => {
				const wi = await sdk.WorkItem.load({
					spaceId: item.project_key,
					workObjectId: item.work_item_type_key,
					workItemId: item.story_id,
				});
				resolve(await wi.getFieldValue('name'));
			});
		}
		async function processArrayParallel(arr = []) {
			const promises = arr.map((item) => asyncOperation(item));
			const results = await Promise.all(promises);
			return results;
		}

		if (groups.length) {
			let relationFieldsName: Record<string, string[]> = {};
			const promises: Promise<{ key: string; value: string[] }>[] = [];
			groups.forEach(async (item, idx) => {
				const currentRelation = relation_fields_detail.find(
					(i) => i.field_key === item.current_field_key,
				);

				if (currentRelation) {
					if (currentRelation.detail?.length) {
						const promise = processArrayParallel(
							currentRelation.detail
						).then((names) => {
							// 返回处理后的键值对
							return {
								key: item.current_field_key,
								value: names,
							};
						});
						promises.push(promise);
					}
				}
			});
			// 等待所有异步操作完成
			Promise.all(promises).then(results => {
				results.forEach(({ key, value }) => {
					relationFieldsName[key] = value;
				});
				setRelationFieldsName(relationFieldsName);
			});
		}
	}, [relation_fields_detail, groups]);

	const renderLabel = (item) => {
		switch (item.field_type) {
			case 'multi_user':
				return userData
					.find((i) => i.field_key === item.current_field_key)
					?.field_value?.map((i) => i.nickname)
					.join('，');
			case 'user':
				return userData.find((i) => i.field_key === item.current_field_key)
					?.field_value?.nickname;
			case 'multi_text':
				if (item.rightlabel) {
					return (
						<div
							className="multi-text outerdocbody editor-kit-outer-container"
							style={{
								overflow: 'hidden',
								minHeight: '180',
								alignItems: 'flex-start',
								display: 'flex',
								position: 'relative',
								borderRadius: 'var(--semi-border-radius-small)',
							}}
						>
							<div
								className="innerdocbody editor-kit-container"
								style={{
									fontSize: '13px',
									width: '100%',
									overflowX: 'hidden',
									color: 'var(--semi-color-text-0)',
								}}
								dangerouslySetInnerHTML={{
									__html: item.rightlabel,
								}}
							/>
						</div>
					);
				}
				return null;
			case 'bool':
				return item.rightlabel === 'true' ? '是' : '否';
			case 'role_owners':
				if (Array.isArray(item.field_value) && item.field_value?.length) {
					return item.field_value.map((_item, idx) => {
						const currentSetting = copied_fields_alias?.find(
							(i) => i.field_alias === _item.role,
						);
						if (
							currentSetting?.field_config.show_in_new_page ||
							copied_fields_alias.length === 0
						) {
							const ownersOptions = userData.find(
								(i) => i.field_key === 'role_owners',
							)?.field_options;
							const owners = userData
								.find((i) => i.field_key === 'role_owners')
								?.field_value?.find((i) => i.role === _item.role)?.owners;
							return (
								<Row
									style={
										idx === item.field_value.length - 1
											? { width: '100%' }
											: {
												width: '100%',
												paddingBottom: 4,
												borderBottom: '1px solid var(--semi-color-border)',
												marginBottom: 6,
											}
									}
								>
									<Col span={10}>
										{ownersOptions?.find((io) => io.id === _item.role)?.name}
									</Col>
									<Col span={12}>
										{owners?.map((i) => i.nickname).join('，')}
									</Col>
								</Row>
							);
						}
						// if (copied_fields_alias.length === 0) {

						// }
						return null;
					});
				}
				return null;
			case 'schedule':
				if (item.rightlabel?.start_time && item.rightlabel?.end_time) {
					const { start_time, end_time } = item.rightlabel;
					return `${moment(start_time).format('YYYY-MM-DD')} ~ ${moment(
						end_time,
					).format('YYYY-MM-DD')}`;
				}
				return null;
			case 'date':
				if (item.rightlabel) {
					return moment(item.rightlabel).format('YYYY-MM-DD');
				}
				return null;
			case 'work_item_related_multi_select':
			case 'work_item_related_select':
				if (relationFieldsName[item.current_field_key]) {
					return relationFieldsName[item.current_field_key].join('，');
				}
				return null;
			default:
				return item.rightlabel;
		}
	};
	useEffect(() => {
		if (!formApi || !groups) {
			return;
		}
		formApi.setValues(
			groups.reduce((pre, cur) => {
				pre[cur.field_key] = cur.field_value;
				return pre;
			}, {}),
			{ isOverride: true },
		);
	}, [formApi, groups?.length]);

	const renderFormItem = (item) => {
		const labelStyle: React.CSSProperties = {
			display: 'flex',
			marginTop: 6,
			flexDirection: 'column',
			marginLeft: 12,
		};
		switch (item.field_type) {
			case 'text': {
				const currentSetting = copied_fields_alias?.find(
					(i) => i.field_alias === item.field_alias,
				);
				if (
					currentSetting?.field_config &&
					currentSetting?.field_config?.show_in_new_page
				) {
					return currentSetting?.field_config?.editable ? (
						<Form.Input
							field={item.field_key}
							label={item.leftlabel}
							placeholder="请输入值"
						/>
					) : (
						<Form.Slot label={{ text: item.leftlabel }}>
							<div className="label-text" style={labelStyle}>
								{renderLabel(item)}
							</div>
						</Form.Slot>
					);
				}
			}
			case 'multi_pure_text': {
				const currentSetting = copied_fields_alias?.find(
					(i) => i.field_alias === item.field_alias,
				);

				if (
					currentSetting?.field_config &&
					currentSetting?.field_config?.show_in_new_page
				) {
					return currentSetting?.field_config?.editable ? (
						<Form.TextArea
							field={item.field_key}
							label={item.leftlabel}
							placeholder="请输入值"
						/>
					) : (
						<Form.Slot
							label={{
								text: item.leftlabel,
								extra: (
									<Tooltip content="如需修改，请在审计项目处进行修改">
										<IconInfoCircle
											style={{ color: 'var(--semi-color-text-2)' }}
										/>
									</Tooltip>
								),
							}}
						>
							<div className="label-text" style={labelStyle}>
								{renderLabel(item)}
							</div>
						</Form.Slot>
					);
				}
			}
			default: {
				const currentSetting = copied_fields_alias?.find(
					(i) => i.field_alias === item.field_alias,
				);
				if (currentSetting?.field_config) {
					return currentSetting?.field_config?.show_in_new_page ? (
						<Form.Slot label={{ text: item.leftlabel }}>
							<div className="label-text" style={labelStyle}>
								{renderLabel(item)}
							</div>
						</Form.Slot>
					) : null;
				}
				return (
					<Form.Slot label={{ text: item.leftlabel }}>
						<div className="label-text" style={labelStyle}>
							{renderLabel(item)}
						</div>
					</Form.Slot>
				);
			}
		}
	};

	return (
		<div
			style={{
				maxHeight: 445,
				overflowY: 'auto',
				width: '100%',
			}}
		>
			<Form
				onValueChange={(v) => {
					const groupsNew = groups.map((item) => {
						if (
							['text', 'multi_pure_text'].includes(item.field_type) &&
							copied_fields_alias?.find(
								(i) => i.field_alias === item.field_alias,
							)
						) {
							item.field_value = v[item.field_key];
						}
						if (item.field_type === 'role_owners') {
							const currentRoleList = item?.field_value.map((i) => i.role);
							const currentSettingRoleList = copied_fields_alias
								?.filter((i) => currentRoleList.includes(i.field_alias))
								?.map((i) => i.field_alias);
							if (currentSettingRoleList?.length) {
								item.field_value = item.field_value.filter((i) =>
									currentSettingRoleList.includes(i.role),
								);
							}
						}
						return item;
					});
					onChange(groupsNew);
				}}
				getFormApi={setFormApi}
				labelPosition="left"
				layout="horizontal"
				className="preview-form"
				labelWidth={150}
			>
				{groups.map((item) => renderFormItem(item))}
			</Form>
		</div>
	);
};
export default Preview;
