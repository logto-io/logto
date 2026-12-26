const connectors = {
  page_title: '연동',
  title: '연동',
  subtitle: '연동을 통해 비밀번호 없는 로그인이나 소셜 로그인을 제공해 보세요.',
  create: '소셜 연동 추가',
  config_sie_notice:
    '새로운 연동이 설정되었어요. 다음 링크에서 설정을 마무리해 주세요. <a>{{link}}</a>.',
  config_sie_link_text: '로그인 경험',
  tab_email_sms: '이메일/SMS 연동',
  tab_social: '소셜 연동',
  connector_name: '연동 이름',
  demo_tip:
    '이 데모 연동에 허용되는 최대 메시지 수는 100개로 제한되며 실제 운영 환경에서의 배포에는 권장되지 않아요.',
  social_demo_tip:
    '데모 연동은 데모 전용으로 설계되었으며 실제 운영 환경에 배포하는 것은 권장되지 않습니다.',
  connector_type: '종류',
  placeholder_title: '소셜 연동',
  placeholder_description:
    'Logto는 널리 사용되는 다양한 소셜 로그인 커넥터를 제공하고 있으며, 표준 프로토콜을 사용하여 자신만의 커넥터를 만들 수도 있어요.',
  save_and_done: '저장 및 완료',
  sms: {
    setup:
      'Logto 기본 서비스 또는 외부 제공업체를 통해 SMS로 인증 코드를 보내세요. <a>더 알아보기</a>',
    external_setup: 'SMS 제공업체를 연결하여 인증 코드를 보내세요. <a>더 알아보기</a>',
    charge:
      '이 테스트에서는 실제로 SMS를 보냅니다. 제공업체가 전송 요청을 수락하면 선불 크레딧에서 요금이 차감되며, 이후 전송에 실패해도 요금이 부과됩니다. 테스트 코드는 인증되지 않으므로 Twilio Verify 이용료는 나중에 환불됩니다.',
    rate: '{{country}} · SMS 건당 {{price}}',
    accepted: '제공업체가 요청을 수락함',
    test_success: '휴대폰에서 테스트 SMS를 확인하세요.',
    test_rejected:
      '테스트 SMS 전송이 거부되었습니다. 전화번호를 확인하거나 나중에 다시 시도하세요.',
    paused: '일일 한도가 $0이므로 SMS 전송이 일시 중지되었습니다.',
    limit:
      '오늘 남은 예산으로는 이 SMS 요금을 결제할 수 없습니다. 일일 지출액은 매일 00:00 UTC에 초기화됩니다.',
    balance: '이 SMS 요금을 결제하기에 선불 잔액이 부족합니다.',
    disabled: 'SMS 전송이 활성화되지 않은 국가입니다: {{country}}.',
    unsaved: '테스트 SMS를 보내기 전에 다음 국가의 변경 내용을 저장하거나 취소하세요: {{country}}.',
    unsupported: 'SMS 전송을 지원하지 않는 국가입니다: {{country}}.',
    plan: '기본 SMS 서비스를 사용하려면 Pro 또는 Enterprise 요금제가 필요합니다.',
    admin: '이 설정을 변경하려면 테넌트 관리자에게 요청하세요.',
    edit_limit: '한도 수정',
    enable: '국가 활성화',
    coverage: '지원 국가 보기',
    verification_limits:
      '인증 코드의 유효 시간은 {{duration}}, 최대 시도 횟수는 {{attempts}}회입니다.',
  },
  type: {
    email: '이메일 연동',
    sms: 'SMS 연동',
    social: '소셜 연동',
  },
  setup_title: {
    email: '이메일 연동 설정',
    sms: 'SMS 연동 설정',
    social: '소셜 연동 추가 및 설정',
  },
  guide: {
    subtitle: '단계별 가이드를 따라 연동해 주세요.',
    general_setting: '일반 설정',
    parameter_configuration: '매개변수 설정',
    test_connection: '연결 테스트',
    name: '소셜 로그인 버튼 이름',
    name_placeholder: '소셜 로그인 버튼 이름을 입력하세요',
    name_tip: '다음과 같이 연동 이름이 출력돼요. "{{name}}으로 계속하기".',
    connector_logo: '연동 로고',
    connector_logo_tip: '로고는 연동 로그인 버튼에 표시됩니다.',
    target: '연동 ID 공급자',
    target_placeholder: '연동 ID 공급자 이름을 입력하세요',
    target_tip: '"IdP 이름"의 값은 소셜 식별자를 구분하기 위한 고유 식별자 문자열이 될 수 있어요.',
    target_tip_standard:
      '"IdP 이름"의 값은 소셜 식별자를 구분하기 위한 고유 식별자 문자열이 될 수 있어요. 이 설정은 연동이 만들어진 후에는 변경할 수 없어요.',
    target_tooltip:
      'Logto의 소셜 연동에서의 "공급자"는 소셜 정보의 원천을 뜻해요. Logto의 디자인은 충돌을 피하기 위해서 같은 "공급자"를 허용하지 않아요. 연동을 추가한 후에는 값을 변경할 수 없으므로 주의해주세요. <a>자세히 알아보기</a>',
    target_conflict:
      '입력한 IdP 이름이 기존 <span>name</span>과 일치해요. 동일한 IdP 이름을 사용하면 사용자가 두 개의 다른 커넥터를 통해 동일한 계정에 액세스할 수 있는 예기치 않은 로그인 동작이 발생할 수 있어요.',
    target_conflict_line2:
      '현재 연동을 동일한 ID 공급자로 바꾸고 이전 사용자가 다시 등록하지 않고도 로그인할 수 있도록 하려면 <span>name</span> 커넥터를 삭제하고 동일한 "IdP 이름"으로 새 커넥터를 만드세요.',
    target_conflict_line3: '다른 ID 공급자에 연결하려면 "IdP 이름"을 수정한 후 계속 진행하세요.',
    config: '여기에 JSON을 입력',
    sync_profile: '프로필 정보 동기화',
    sync_profile_only_at_sign_up: '회원가입할 때 동기화',
    sync_profile_each_sign_in: '로그인할 때마다 동기화',
    sync_profile_tip: '이름과 아바타와 같은 기본적인 사용자 프로필을 동기화해요.',
    skip_mfa: {
      title: 'MFA 건너뛰기',
      description:
        '이 커넥터에서 기본 MFA 인증 및 등록을 건너뜁니다. 사용자 또는 조직에 명시적으로 설정된 요구 사항, 적응형 MFA 및 앱에서 요청한 MFA는 계속 적용됩니다.',
    },
    enable_token_storage: {
      title: '지속적인 API 액세스를 위한 토큰 저장',
      description:
        'Secret Vault에 액세스 및 새로 고침 토큰을 저장하세요. 사용자의 반복적인 동의 없이 자동 API 호출을 허용합니다. 예: 지속적인 권한 부여로 여러분의 AI 에이전트가 Google 캘린더에 이벤트를 추가하도록 하세요. <a>타사 API 호출 방법 알아보기</a>',
    },
    callback_uri: '리디렉션 URI(콜백 URI)',
    callback_uri_description:
      '리디렉션 URI는 소셜 인증 이후 사용자가 다시 이동하는 위치입니다. 표시된 모든 URI를 IdP 구성에 추가하세요.',
    callback_uri_custom_domain_description:
      'Logto에서 여러 <a>사용자 지정 도메인</a>을 사용하는 경우 각 도메인에서 소셜 로그인이 동작하도록 모든 해당 콜백 URI를 IdP에 반드시 추가하세요.\n\n기본 Logto 도메인 (*.logto.app)은 항상 유효하므로 해당 도메인에서의 로그인을 지원하려는 경우에만 포함하세요.',
    acs_url: '단언 소비 서비스 URL',
  },
  platform: {
    universal: '일반',
    web: '웹',
    native: '네이티브',
  },
  add_multi_platform: ' 다양한 플랫폼 지원, 플랫폼을 선택해주세요.',
  drawer_title: '연동 가이드',
  drawer_subtitle: '연동하기 위해 가이드를 따라 주세요.',
  unknown: '알 수 없는 연동',
  standard_connectors: '기본 커넥터',
  create_form: {
    third_party_connectors:
      '타사 공급자를 통합하여 빠른 소셜 로그인, 소셜 계정 연결, API 액세스를 제공합니다. <a>자세히 알아보기</a>',
    email_connector_upsell: {
      title: 'Logto 기본 이메일 서비스',
      description:
        '설정 없이 바로 이메일을 보낼 수 있습니다. 인증 코드와 매직 링크를 즉시 전송하세요.',
    },
    standard_connectors: '또는 표준 프로토콜로 사용자의 소셜 커넥터를 맞춤화할 수 있습니다.',
  },
};

export default Object.freeze(connectors);
