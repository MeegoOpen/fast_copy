import manifestConfig from '../../plugin.config.json';

export const { pluginId: APP_KEY, siteDomain, apiHostPrefix } = manifestConfig;

export const requestHost = siteDomain;
export const apiHost = apiHostPrefix;