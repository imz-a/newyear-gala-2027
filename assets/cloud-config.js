/* 元旦联欢会 · 云端连接配置（公开配置，不含任何密钥） */
window.GALA_CONFIG = {
  endpoint: 'https://newyear-gala-95034.app.workbuddy.host',
  oauthRelayBaseUrl: 'https://www.workbuddy.cn/v2/as/genie-baas/oauth',
  publishableKey: 'wbpk_Mf3xSkSRDbUmBbNxcJXvGC_xGCHji4z9X65qNR8piF2U3Qs2uzCI4KS'
};

(function () {
  var client = null;
  try {
    if (window.WorkBuddyCloud && typeof window.WorkBuddyCloud.createWorkBuddyCloud === 'function') {
      client = window.WorkBuddyCloud.createWorkBuddyCloud({
        endpoint: window.GALA_CONFIG.endpoint,
        oauthRelayBaseUrl: window.GALA_CONFIG.oauthRelayBaseUrl,
        publishableKey: window.GALA_CONFIG.publishableKey
      });
    }
  } catch (err) {
    console.error('云端服务初始化失败', err);
  }

  function parseData(data) {
    if (typeof data === 'string') {
      try { return JSON.parse(data); } catch (e) { return data; }
    }
    return data;
  }

  window.GalaCloud = {
    isReady: function () { return !!client; },
    rpc: async function (name, params) {
      if (!client) {
        var unavailable = new Error('service_unavailable');
        unavailable.code = 'service_unavailable';
        throw unavailable;
      }
      var result = await client.database.rpc(name, params || {});
      if (result && result.error) {
        var failure = new Error(result.error.message || 'request_failed');
        failure.code = result.error.code || 'request_failed';
        throw failure;
      }
      return parseData(result ? result.data : null);
    }
  };
})();
