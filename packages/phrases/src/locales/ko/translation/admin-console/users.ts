const users = {
  page_title: '사용자 관리',
  title: '사용자 관리',
  subtitle: '사용자의 신원을 추가, 삭제, 수정, 조회하여 관리해보세요.',
  create: '사용자 추가',
  create_subtitle: '다음 중 적어도 하나의 필드를 제공해주세요.',
  error_missing_identifier: '사용자를 생성하려면 적어도 하나의 식별자를 제공해야 합니다.',
  user_name: '사용자',
  application_name: '어플리케이션으로부터',
  latest_sign_in: '최근 로그인 시각',
  create_form_username: '사용자 이름',
  create_form_password: '비밀번호',
  create_form_name: '이름',
  placeholder_name: '홍길동',
  placeholder_email: 'honggildong@example.com',
  placeholder_username: 'user123',
  placeholder_phone: '+82 2-1234-5678',
  unnamed: '이름없음',
  search: '이름, 이메일, 전화번호, ID로 검색',
  check_user_detail: '사용자 상세정보 확인',
  placeholder_title: '사용자 관리',
  placeholder_description:
    '각 사용자에게는 모든 사용자 정보가 포함된 프로필이 있어요. 프로필은 기본 데이터, 소셜 인증, 사용자 지정 데이터로 구성돼요.',
  dev_tenant_data_retention_notice:
    '개발 테넌트에서는 90일이 지난 사용자 계정이 자동으로 삭제됩니다. <a>자세히 알아보기</a>',
  retention: {
    unlinked_notice:
      '개발 테넌트에서는 생성된 지 90일이 지난 사용자 계정이 자동으로 삭제됩니다. 이 테넌트를 Pro 또는 Enterprise 테넌트에 연결한 다음 보관할 테스트 사용자를 선택하세요. <a>자세히 알아보기</a>',
    linked_notice:
      'Logto Cloud는 이 개발 테넌트에서 보관 중인 계정을 제외하고 생성된 지 90일이 지난 계정을 자동으로 삭제합니다. <a>자세히 알아보기</a>',
    retained: '보관 중',
    counter: '{{limit}}명 중 {{total}}명 보관 중',
    retain: '사용자 보관',
    stop: '보관 중지',
    stop_title: '{{name}} 사용자의 보관을 중지할까요?',
    stop_warning:
      '다음 정기 정리 시점에 이 계정이 생성된 지 90일이 지났다면 Logto Cloud에서 계정을 삭제합니다.',
    limit_reached: '보관 한도인 {{limit}}명에 도달했습니다. 먼저 다른 사용자의 보관을 중지하세요.',
    saved: '사용자를 보관했습니다.',
    stopped: '사용자 보관을 중지했습니다.',
    unlinked: '이 테넌트는 더 이상 프로덕션 테넌트에 연결되어 있지 않습니다.',
  },
};

export default Object.freeze(users);
