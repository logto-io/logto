const domain = {
  status: {
    connecting: '연결 중...',
    in_use: '사용 중',
    failed_to_connect: '연결 실패',
  },
  update_endpoint_notice:
    '사용자 지정 도메인을 사용하려면 애플리케이션에서 소셜 커넥터 콜백 URI 및 Logto 엔드포인트의 도메인을 업데이트해야합니다.',
  error_hint: 'DNS 레코드를 업데이트해야합니다. {{value}}초마다 체크하도록 계속합니다.',
  custom: {
    custom_domain: '사용자 지정 도메인',
    custom_domain_description:
      '로그인에 자체 도메인을 사용하세요. Cloudflare DNS를 사용하는 경우 프록시를 켠 상태로 CNAME 레코드를 추가할 수 있습니다.',
    custom_domain_field: '사용자 지정 도메인',
    custom_domain_placeholder: 'auth.domain.com',
    add_custom_domain_field: '사용자 지정 도메인 추가',
    custom_domains_field: '사용자 지정 도메인',
    add_domain: '도메인 추가',
    invalid_domain_format:
      '유효한 도메인 URL을 제공해야합니다. 최소 세 부분으로 구성되어야 하며 예를 들어 "auth.domain.com."이어야 합니다.',
    verify_domain: '도메인 확인',
    enable_ssl: 'SSL 사용',
    checking_dns_tip:
      'DNS 레코드를 구성한 후 자동 프로세스가 실행되며 최대 24시간이 걸릴 수 있습니다. 인터페이스에서 이 작업을 나갈 수 있습니다.',
    enable_ssl_tip:
      'SSL 사용은 자동으로 실행되며 최대 24시간이 걸릴 수 있습니다. 이 인터페이스를 나갈 수 있습니다.',
    generating_dns_records: 'DNS 레코드 생성 중...',
    add_dns_records: '이 DNS 레코드를 DNS 공급자에 추가하세요.',
    dns_table: {
      type_field: '유형',
      name_field: '이름',
      value_field: '값',
    },
    deletion: {
      delete_domain: '도메인 삭제',
      reminder: '사용자 지정 도메인 삭제',
      description: '이 사용자 지정 도메인을 삭제하시겠습니까?',
      in_used_description:
        '이 사용자 지정 도메인 "<span>{{domain}}</span>"이 현재 사용 중입니다. 삭제하시겠습니까?',
      in_used_tip:
        '이전에 소셜 커넥터 공급자나 애플리케이션 엔드포인트에 이 사용자 지정 도메인을 설정한 경우 로그인 버튼이 작동하도록 먼저 Logto 기본 도메인의 "<span>{{domain}}</span>" URI를 수정해야합니다.',
      deleted: '사용자 지정 도메인을 성공적으로 삭제했습니다!',
    },
    config_custom_domain_description:
      '다음 기능을 설정하려면 사용자 지정 도메인을 구성하세요: 애플리케이션, 소셜 커넥터, 엔터프라이즈 커넥터.',
    verification_files: {
      title: '도메인 확인 파일',
      description:
        '이 사용자 지정 도메인에서 작은 텍스트 또는 JSON 파일을 제공하여 타사 서비스에 도메인 소유권을 확인합니다.',
      add: '확인 파일 추가',
      empty: '구성된 확인 파일이 없습니다.',
      path: '파일 경로',
      content_type: '콘텐츠 유형',
      content_type_text: '일반 텍스트',
      content_type_json: 'JSON',
      content: '파일 내용',
      content_placeholder: '확인 파일의 정확한 내용을 붙여넣으세요',
      required: '필수 항목입니다.',
      invalid_path:
        '도메인 루트에서는 확장자가 있는 파일 이름을 사용하거나 /.well-known/ 아래의 경로를 사용하세요. 문자, 숫자, 마침표, 하이픈 및 밑줄만 지원됩니다.',
      duplicate_path: '이 경로를 사용하는 확인 파일이 이미 있습니다.',
      content_too_long: '파일 내용은 16,384자를 초과할 수 없습니다.',
      invalid_json: '유효한 JSON 내용을 입력하세요.',
    },
  },
  default: {
    disabled: '비활성화됨',
    active_custom_domain_required:
      '기본 도메인이 비활성화된 동안에는 하나 이상의 사용자 지정 도메인을 활성 상태로 유지하세요.',
    disable_title: '기본 도메인을 비활성화할까요?',
    disable_notice:
      '{{domain}}에 대한 공개 요청이 차단됩니다. 먼저 SDK 엔드포인트, 토큰 발급자 및 콜백 URL을 업데이트하세요. 이 도메인에 등록한 패스키는 사용자 지정 도메인에서 사용할 수 없습니다.',
    default_domain: '기본 도메인',
    default_domain_description:
      'Logto는 추가 구성 없이 사용할 수 있는 미리 구성된 기본 도메인을 제공합니다. 이 기본 도메인은 사용자 지정 도메인을 사용하지 않더라도 백업 옵션으로 사용됩니다.',
    default_domain_field: 'Logto 기본 도메인',
  },
  custom_endpoint_note:
    '이 엔드포인트의 도메인 이름을 필요에 따라 사용자 정의할 수 있습니다. "{{custom}}" 또는 "{{default}}" 중 하나를 선택하세요.',
  custom_social_callback_url_note:
    '이 URI의 도메인 이름을 애플리케이션 엔드포인트와 일치하도록 사용자 정의할 수 있습니다. "{{custom}}" 또는 "{{default}}" 중 하나를 선택하세요.',
  custom_acs_url_note:
    '이 URI의 도메인명을 사용자의 ID 공급자 Assertion Consumer 서비스 URL과 일치하도록 사용자 정의할 수 있습니다. "{{custom}}" 또는 "{{default}}" 중 하나를 선택하세요.',
  switch_custom_domain_tip:
    '해당 엔드포인트를 보려면 도메인을 전환하세요. <a>사용자 지정 도메인</a>을 통해 더 많은 도메인을 추가할 수 있습니다.',
  switch_saml_app_domain_tip:
    '해당 URL을 보려면 도메인을 전환하세요. SAML 프로토콜에서는 메타데이터 URL을 접근 가능한 어떤 도메인에서도 호스팅할 수 있습니다. 하지만 선택한 도메인이 SP가 사용자를 인증을 위해 리디렉션하는 SSO 서비스 URL을 결정하며, 이는 로그인 경험과 URL 노출에 영향을 줍니다.',
  switch_saml_connector_domain_tip:
    '해당 URL을 보려면 도메인을 전환하세요. 선택한 도메인은 ACS URL을 결정하며, 이는 SSO 로그인 후 사용자가 리디렉션되는 위치에 영향을 줍니다. 애플리케이션이 기대하는 리디렉션 동작과 일치하는 도메인을 선택하세요.',
};

export default Object.freeze(domain);
