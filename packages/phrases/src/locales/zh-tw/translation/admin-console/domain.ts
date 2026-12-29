const domain = {
  status: {
    connecting: '連線中...',
    in_use: '使用中',
    failed_to_connect: '連線失敗',
  },
  update_endpoint_notice:
    '不要忘記在應用程式中更新社交連接器回呼 URI 和 Logto 端點的域，如果您想使用自訂域來使用這些功能。',
  error_hint: '請確保您更新了您的 DNS 記錄。 我們將繼續每{{value}}秒檢查一次。',
  custom: {
    custom_domain: '自訂網域',
    custom_domain_description:
      '使用你自己的網域登入。如果你使用 Cloudflare DNS，新增 CNAME 記錄時無需關閉代理。',
    custom_domain_field: '自訂網域',
    custom_domain_placeholder: 'auth.domain.com',
    add_custom_domain_field: '新增自訂網域',
    custom_domains_field: '自訂網域',
    add_domain: '新增網域',
    invalid_domain_format: '請提供一個有效的網域，至少包含三個部分，例如 "auth.domain.com."',
    verify_domain: '驗證網域',
    enable_ssl: '啟用 SSL',
    checking_dns_tip:
      '當您配置 DNS 記錄後，這個過程將自動執行，它可能需要長達 24 小時。 您可以在執行期間離開這個介面。',
    enable_ssl_tip: '啟用 SSL 將自動執行，可能需要長達 24 小時。您可以在執行期間離開此介面。',
    generating_dns_records: '正在生成 DNS 記錄...',
    add_dns_records: '請將這些 DNS 記錄加入您的 DNS 供應商。',
    dns_table: {
      type_field: '類型',
      name_field: '名稱',
      value_field: '值',
    },
    deletion: {
      delete_domain: '刪除網域',
      reminder: '刪除自訂網域',
      description: '您確定要刪除此自訂網域嗎？',
      in_used_description: '您確定要刪除此自訂網域 "<span>{{domain}}</span>" 嗎？',
      in_used_tip:
        '如果您以前在社交聯繫運營商或應用端點中設定了此自訂網域，則需要先將 URI 更改為 Logto 預設網域"<span>{{domain}}</span>"。 這是社交登入按鈕正常工作所必需的。',
      deleted: '成功刪除自訂網域！',
    },
    config_custom_domain_description:
      '設定自訂網域以配置以下功能：應用程式、社交連接器與企業連接器。',
    verification_files: {
      title: '網域驗證檔案',
      description: '透過此自訂網域提供小型文字或 JSON 檔案，以便向第三方服務驗證網域擁有權。',
      add: '新增驗證檔案',
      empty: '尚未設定驗證檔案。',
      path: '檔案路徑',
      content_type: '內容類型',
      content_type_text: '純文字',
      content_type_json: 'JSON',
      content: '檔案內容',
      content_placeholder: '貼上驗證檔案的確切內容',
      required: '此欄位為必填。',
      invalid_path:
        '請在網域根目錄使用帶副檔名的檔案名稱，或使用 /.well-known/ 下的路徑。僅支援英文字母、數字、句點、連字號及底線。',
      duplicate_path: '已有驗證檔案使用此路徑。',
      content_too_long: '檔案內容不得超過 16,384 個字元。',
      invalid_json: '請輸入有效的 JSON 內容。',
    },
  },
  default: {
    disabled: '已停用',
    active_custom_domain_required: '停用預設網域時，至少需要保留一個已啟用的自訂網域。',
    disable_title: '停用預設網域？',
    disable_notice:
      '停用後，{{domain}} 將不再接受公開請求。請先更新 SDK 端點、權杖簽發者和回呼 URL。在此網域註冊的通行金鑰無法用於自訂網域。',
    default_domain: '預設網域',
    default_domain_description:
      'Logto 提供預先配置的預設網域，無需進行任何其他設定即可使用。即使啟用了自訂網域，此預設網域也可作為備用選項。',
    default_domain_field: 'Logto 預設網域',
  },
  custom_endpoint_note: '您可以根據需要自訂這些端點的網域。選擇“{{custom}}”或“{{default}}”。',
  custom_social_callback_url_note:
    '您可以自訂此 URI 的網域以匹配您的應用程式端點。選擇“{{custom}}”或“{{default}}”。',
  custom_acs_url_note:
    '您可以自訂此 URI 的網域以匹配您的身份提供者斷言使用者服務 URL。選擇“{{custom}}”或“{{default}}”。',
  switch_custom_domain_tip: '切換網域以檢視對應的端點。透過 <a>自訂網域</a> 新增更多網域。',
  switch_saml_app_domain_tip:
    '切換網域以檢視對應的 URL。對於 SAML 協定，中繼資料 URL 可部署在任何可存取的網域。但所選網域決定 SP 用於將終端使用者重新導向進行驗證的 SSO 服務 URL，影響登入體驗與 URL 呈現。',
  switch_saml_connector_domain_tip:
    '切換網域以檢視對應的 URL。所選網域決定你的 ACS URL，影響使用者在 SSO 登入後被重新導向的位置。請選擇符合應用程式預期重新導向行為的網域。',
};

export default Object.freeze(domain);
