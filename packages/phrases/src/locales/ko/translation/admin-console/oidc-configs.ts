const oidc_configs = {
  sessions_card_title: 'Logto 세션',
  sessions_card_description:
    'Logto 인증 서버에 저장되는 세션 정책을 사용자 지정합니다. 사용자 전역 인증 상태를 기록하여 SSO를 활성화하고 앱 간 무중단 재인증을 허용합니다.',
  session_max_ttl_in_days: '세션 최대 수명(TTL) (일)',
  session_max_ttl_in_days_tip:
    '세션 생성 시점부터 적용되는 절대 만료 한도입니다. 활동 여부와 관계없이 이 고정 기간이 지나면 세션이 종료됩니다.',
  cloud_private_key_rotation_notice:
    'Logto Cloud에서는 개인 키 회전이 4시간의 유예 기간 후에 적용됩니다.',
  conformance_card_title: 'OIDC 표준 준수',
  conformance_card_description:
    'ID 토큰과 userinfo 응답이 OIDC 표준을 엄격하게 준수할지 선택하세요.',
  updated_at_in_seconds: '`updated_at`을 초 단위로 반환',
  updated_at_in_seconds_description:
    'OIDC 요구 사항에 따라 `updated_at`을 Unix 에포크부터 경과한 초 단위로 반환합니다. 이 설정이 꺼져 있으면 Logto는 기존 밀리초 형식을 사용합니다. 이 설정을 변경하면 `updated_at`을 매핑하는 SAML 앱에도 영향을 줍니다.',
  demo_apps_card_title: '기본 제공 데모 앱',
  enable_demo_apps: '데모 앱 활성화',
  demo_apps_description:
    '사용자가 실시간 미리 보기에서 로그인 환경을 체험하고 기기 인증 흐름을 테스트할 수 있습니다. 이 설정을 끄면 두 데모 페이지와 해당 OIDC 클라이언트가 비활성화됩니다.',
  demo_apps_disabled_tip: '이 테넌트에서는 데모 앱이 비활성화되어 있습니다.',
  demo_apps_settings: '설정으로 이동',
  demo_apps_disabled:
    '이 테넌트에서는 데모 앱이 비활성화되어 있어 실시간 미리 보기를 사용할 수 없습니다.',
};

export default Object.freeze(oidc_configs);
