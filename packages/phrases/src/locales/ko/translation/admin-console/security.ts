const security = {
  page_title: '보안',
  title: '보안',
  subtitle: '정교한 공격에 대한 고급 보호를 구성합니다.',
  tabs: {
    captcha: 'CAPTCHA',
    password_policy: '비밀번호 정책',
    blocklist: '차단 목록',
    general: '일반',
    test_identifiers: '테스트 식별자',
  },
  bot_protection: {
    title: '봇 보호',
    description:
      '자동화된 위협을 차단하기 위해 회원가입, 로그인 및 비밀번호 복구 시 CAPTCHA를 활성화합니다.',
    captcha: {
      title: 'CAPTCHA',
      placeholder: 'CAPTCHA 제공업체를 선택하고 통합을 설정합니다.',
      add: 'CAPTCHA 추가',
    },
    settings: '설정',
    enable_captcha: 'CAPTCHA 활성화',
    enable_captcha_description:
      '회원가입, 로그인, 비밀번호 복구 흐름에 대해 CAPTCHA 검증을 활성화합니다.',
  },
  create_captcha: {
    setup_captcha: 'CAPTCHA 설정',
  },
  captcha_providers: {
    recaptcha_enterprise: {
      name: 'reCAPTCHA Enterprise',
      description:
        'Google의 엔터프라이즈급 CAPTCHA 솔루션은 고급 위협 감지 및 상세한 보안 분석을 제공하여 웹사이트를 사기 활동으로부터 보호합니다.',
    },
    turnstile: {
      name: 'Cloudflare Turnstile',
      description:
        'Cloudflare의 스마트 CAPTCHA 대안으로, 시각적 퍼즐 없이 원활한 사용자 경험을 보장하면서 비침투적인 봇 보호를 제공합니다.',
    },
    cap: {
      name: 'Cap',
      description:
        '시각적 퍼즐이나 타사 서비스 없이 작업 증명을 사용하는 오픈 소스 자체 호스팅 CAPTCHA로, 다른 CAPTCHA 서비스에 접근할 수 없는 지역에 적합합니다.',
    },
    geetest: {
      name: 'GeeTest',
      description:
        '중국 본토에서 안정적으로 동작하며 현지화된 챌린지를 제공하는 GeeTest 적응형 CAPTCHA입니다.',
    },
    friendly_captcha: {
      name: 'Friendly Captcha',
      description:
        '시각적 퍼즐 없이 개인정보 보호를 우선하고 GDPR을 준수하는 작업 증명 방식 CAPTCHA입니다.',
    },
    fcaptcha: {
      name: 'FCaptcha',
      description: '사용자를 방해하지 않고 백그라운드에서 봇을 감지하는 자체 호스팅 CAPTCHA입니다.',
    },
  },
  captcha_details: {
    back_to_security: '보안으로 돌아가기',
    page_title: 'CAPTCHA 세부사항',
    check_readme: 'README 확인',
    options_change_captcha: 'CAPTCHA 제공자 변경',
    connection: '연결',
    description: '캡차 연결을 구성합니다.',
    site_key: '사이트 키',
    secret_key: '비밀 키',
    project_id: '프로젝트 ID',
    domain: '도메인 (선택사항)',
    domain_placeholder: 'www.google.com (기본값) 또는 recaptcha.net',
    recaptcha_key_id: 'reCAPTCHA 키 ID',
    recaptcha_api_key: '프로젝트의 API 키',
    cap_endpoint: 'Cap 엔드포인트',
    cap_endpoint_placeholder: 'https://cap.example.com',
    cap_endpoint_http_notice:
      '이 엔드포인트는 HTTP를 사용하므로 로컬 개발에만 적합합니다. 브라우저는 HTTPS 로그인 페이지의 HTTP 요청을 차단하며, 시크릿 키가 암호화되지 않은 채 전송됩니다. 프로덕션에서는 HTTPS를 사용하세요.',
    geetest_captcha_id: 'CAPTCHA ID',
    geetest_captcha_key: 'CAPTCHA 키',
    friendly_captcha_api_key: 'API 키',
    friendly_captcha_api_endpoint: 'API 엔드포인트',
    friendly_captcha_api_endpoint_global: '글로벌',
    friendly_captcha_api_endpoint_eu: 'EU',
    fcaptcha_endpoint: 'FCaptcha 엔드포인트',
    fcaptcha_endpoint_placeholder: 'https://fcaptcha.example.com',
    fcaptcha_endpoint_error:
      '인증 정보, 쿼리 매개변수, 프래그먼트, 와일드카드가 없는 HTTP 또는 HTTPS 기본 URL을 입력하세요.',
    deletion_description: '이 CAPTCHA 제공자를 삭제하시겠습니까?',
    captcha_deleted: 'CAPTCHA 제공자가 성공적으로 삭제되었습니다',
    setup_captcha: 'CAPTCHA 설정',
    mode: '인증 모드',
    mode_invisible: '보이지 않음',
    mode_checkbox: '체크박스',
    mode_notice:
      '인증 모드는 Google Cloud Console의 reCAPTCHA 키 설정에서 정의됩니다. 여기서 모드를 변경하려면 일치하는 키 유형이 필요합니다.',
    score_threshold: '점수 임계값',
    score_threshold_description:
      '임계값보다 낮은 점수는 거부됩니다. 0.0은 모든 점수를 허용하고 1.0은 완벽한 점수만 허용합니다. 기본값은 0.5입니다.',
    score_threshold_error: '점수 임계값은 0에서 1 사이여야 합니다.',
  },
  password_policy: {
    password_requirements: '비밀번호 요구사항',
    password_requirements_description:
      '사용자 자격 증명 탈취 및 약한 비밀번호 공격을 방어하기 위해 비밀번호 요구사항을 강화하세요.',
    minimum_length: '최소 길이',
    minimum_length_description: 'NIST는 <a>최소 8자리</a>를 권장합니다.',
    minimum_length_error: '최소 길이는 {{min}} ~ {{max}}(포함) 사이여야 합니다.',
    minimum_required_char_types: '최소 필요 문자 유형',
    minimum_required_char_types_description:
      '문자 유형: 대문자(A-Z), 소문자(a-z), 숫자(0-9), 특수 기호({{symbols}}).',
    password_rejection: '비밀번호 거부',
    compromised_passwords: '위험한 비밀번호',
    breached_passwords: '유출된 비밀번호',
    breached_passwords_description: '이전에 유출된 비밀번호를 거부합니다.',
    restricted_phrases: '보안에 좋지 않은 구문',
    restricted_phrases_tooltip:
      '3글자 이상의 다른 글자와 함께 조합하지 않는 한 이러한 구문을 피하세요.',
    repetitive_or_sequential_characters: '반복된 혹은 순차적인 문자',
    repetitive_or_sequential_characters_description: '예: "AAAA", "1234", "abcd" 등.',
    user_information: '사용자 정보',
    user_information_description: '예: 이메일 주소, 전화 번호, 사용자 이름 등.',
    custom_words: '사용자 정의 단어',
    custom_words_description:
      '컨텍스트에 따라 맞춤형 단어입니다. 대소문자를 구분하지 않으며, 한 줄에 하나씩 작성하세요.',
    custom_words_placeholder: '서비스 이름, 회사 이름 등.',
    password_expiration: '비밀번호 만료',
    password_expiration_description:
      '설정된 일수가 지난 후 사용자가 비밀번호를 재설정하도록 요구합니다. SSO 또는 패스키를 통해 로그인하는 사용자는 영향을 받지 않습니다.',
    enable_password_expiration: '비밀번호 만료 활성화',
    enable_password_expiration_description:
      '사용자가 주기적으로 비밀번호를 재설정하도록 요구합니다. 비밀번호 변경 날짜가 기록되지 않은 기존 사용자는 이 정책이 활성화된 날짜를 기준으로 평가됩니다.',
    enable_password_expiration_tip:
      '로그인 환경에서 유효한 커넥터가 연결된 비밀번호 찾기 방법을 하나 이상 구성한 후에만 비밀번호 만료를 활성화할 수 있습니다.',
    expiration_period: '비밀번호 유효 기간 (일)',
    expiration_period_description: '비밀번호가 만료되기 전까지 유효한 일수입니다.',
    expiration_period_error: '비밀번호 유효 기간은 {{min}}일에서 {{max}}일 사이여야 합니다.',
    password_expiration_recovery_reminder:
      '일부 사용자는 비밀번호 복구 코드를 받을 이메일 주소나 전화번호가 없어 만료된 비밀번호를 재설정하지 못할 수 있습니다. 모든 사용자가 비밀번호를 복구할 수 있도록 가입 시 이메일 주소 또는 전화번호를 필수로 요구하세요.',
  },
  verification_code_policy: {
    card_title: '인증 코드',
    card_description:
      '로그인, 가입, 비밀번호 재설정 흐름에서 사용되는 인증 코드의 만료 시간과 최대 재시도 횟수를 설정하세요.',
    managed_sms_notice:
      'SMS 인증 코드에는 SMS 연동의 제한(유효 시간 {{duration}}, 최대 시도 횟수 {{attempts}}회)이 적용돼요. 이 설정은 이메일 인증 코드에만 적용돼요.',
    enable: {
      title: '인증 코드 설정 사용자 지정',
      description: '인증 코드 만료 시간과 최대 재시도 횟수를 사용자 지정할 수 있도록 허용해요.',
    },
    expiration_duration: {
      title: '만료 시간(초)',
      description: '인증 코드가 전송된 후 유효하게 유지되는 시간(초)이에요.',
      error_message: '만료 시간은 60초에서 3600초 사이여야 해요.',
    },
    max_retry_attempts: {
      title: '최대 재시도 횟수',
      description: '코드가 무효화되기 전에 허용되는 최대 인증 실패 횟수예요.',
      error_message: '최대 재시도 횟수는 1에서 100 사이여야 해요.',
    },
  },

  test_identifiers: {
    description:
      '앱 스토어 심사자나 자동화 테스트 등을 위해 특정 이메일 주소와 전화번호에 고정 인증 코드를 설정하세요. Logto는 해당 대상에게 메시지를 보내지 않아요. 고정 코드는 MFA에 사용할 수 없어요.',
    warning:
      '코드를 아는 사람은 누구나 해당 계정에 로그인할 수 있어요. 테스트용으로 만든 계정의 식별자만 추가하고, 더 이상 필요하지 않으면 삭제하세요.',
    identifier: '이메일 주소 또는 국가 코드를 포함한 전화번호',
    code: '6자리 코드',
    expires_at: '만료일 (선택 사항)',
    add: '테스트 식별자 추가',
    identifier_error: '유효한 이메일 주소 또는 전화번호를 입력하세요.',
    duplicate_error: '이미 추가된 식별자예요.',
    code_error: '코드는 숫자 6자리여야 해요.',
  },
  sentinel_policy: {
    card_title: '식별자 잠금',
    card_description:
      '잠금은 기본 설정으로 모든 사용자에게 제공되며, 더 많은 제어를 위해 사용자 정의할 수 있습니다.\n\n여러 번의 인증 실패 시도 (예: 연속적으로 잘못된 비밀번호 또는 인증 코드) 후에 식별자를 임시로 잠가 강제 접근을 방지합니다.',
    enable_sentinel_policy: {
      title: '잠금 경험 사용자 정의',
      description:
        '잠금 전 최대 실패 로그인 시도 횟수, 잠금 지속 시간 및 즉각적인 수동 잠금 해제의 사용자 정의를 허용합니다.',
    },
    max_attempts: {
      title: '최대 실패 시도 횟수',
      description: '최대 로그인 시도 실패 횟수에 도달하면 식별자를 임시로 잠급니다.',
      error_message: '최대 실패 시도 횟수는 0보다 커야 합니다.',
    },
    lockout_duration: {
      title: '잠금 지속 시간 (분)',
      description: '최대 실패 시도 한도를 초과한 후 일정 시간 동안 로그인을 차단합니다.',
      error_message: '잠금 지속 시간은 최소 1분 이상이어야 합니다.',
    },
    manual_unlock: {
      title: '수동 잠금 해제',
      description:
        '사용자의 신원을 확인하고 식별자 또는 사용자 ID를 입력하여 즉시 사용자를 잠금 해제합니다.',
      unblock_by_identifiers: '식별자 또는 사용자 ID로 차단 해제',
      modal_description_1:
        '여러 번의 로그인/가입 또는 보안 인증 시도 실패로 인해 식별자 또는 사용자 ID가 일시적으로 잠겼습니다. 보안을 위해 잠금 기간 후 접근이 자동으로 복원됩니다.',
      modal_description_2:
        ' 사용자의 신원을 확인하고 비인가 접근 시도가 없는 경우에만 수동으로 잠금을 해제하십시오.',
      placeholder: '식별자 또는 사용자 ID 입력 (이메일 주소 / 전화 번호 / 사용자 이름 / 사용자 ID)',
      confirm_button_text: '지금 잠금 해제',
      success_toast: '성공적으로 잠금 해제되었습니다',
      duplicate_identifier_error: '식별자 또는 사용자 ID가 이미 추가되었습니다',
      empty_identifier_error: '최소 하나의 식별자 또는 사용자 ID를 입력하세요',
    },
  },
  blocklist: {
    card_title: '이메일 차단 목록',
    card_description: '높은 위험 또는 원치 않는 이메일 주소를 차단하여 사용자 기반을 제어합니다.',
    custom_email_allowlist: {
      title: '사용자 지정 이메일 주소 허용',
      description:
        '신규 가입 및 새로 연결되는 이메일에 특정 이메일 도메인, 이메일 주소 또는 와일드카드 패턴만 허용하는 규칙을 추가하세요. 예: bar@example.com, @example.com, foo*@example.com, *@example.com. gmail.com과 googlemail.com 도메인은 동일하게 처리되며 로컬 부분의 점은 무시되므로 foo.bar@gmail.com은 foobar@googlemail.com과 일치합니다.',
      placeholder: '이메일 주소, 도메인 또는 와일드카드 패턴 입력',
      duplicate_error: '이메일 주소, 도메인 또는 와일드카드 이메일 주소 패턴이 이미 추가되었습니다',
      invalid_format_error:
        '유효한 이메일 주소(bar@example.com), 도메인(@example.com) 또는 와일드카드 이메일 주소 패턴(foo*@example.com, *@example.com)이어야 합니다',
      warnings: {
        identical_entries:
          '일부 허용 목록 항목이 차단 규칙에도 존재합니다. 일치하는 이메일은 계속 차단될 수 있습니다.',
        blocked_exact_email:
          '일부 정확한 허용 목록 이메일이 차단 규칙과 일치합니다. 일치하는 이메일은 계속 차단될 수 있습니다.',
        blocked_subaddressing:
          '일부 허용 목록 항목에 더하기 기호(+)가 포함되어 있지만 이메일 하위 주소 지정이 차단되어 있습니다.',
        effectively_unusable:
          '이 검사에 따르면 현재 허용 목록은 새 이메일을 통과시키지 못할 수 있습니다.',
      },
    },
    disposable_email: {
      title: '일회용 이메일 주소 차단',
      description:
        '일회용 또는 임시 이메일 주소를 사용한 가입 시도를 거부하도록 활성화하여 스팸을 방지하고 사용자 품질을 향상시킬 수 있습니다.',
    },
    email_subaddressing: {
      title: '이메일 서브주소 차단',
      description:
        '이용하여 가입 시도를 거부하도록 활성화하면 더하기 기호 (+) 및 추가 문자가 있는 이메일 서브주소에서 등록 시도 (예: user+alias@foo.com)를 거부할 수 있습니다.',
    },
    custom_email_address: {
      title: '사용자 정의 이메일 주소 차단',
      description:
        '특정 이메일 도메인, 이메일 주소 또는 와일드카드 패턴이 UI를 통해 등록되거나 연결되지 않도록 하는 규칙을 추가하세요. 예: bar@example.com, @example.com, foo*@example.com, *@example.com. gmail.com과 googlemail.com 도메인은 동일하게 처리되며 로컬 부분의 점은 무시되므로 foo.bar@gmail.com은 foobar@googlemail.com과 일치합니다.',
      placeholder: '이메일 주소, 도메인 또는 와일드카드 패턴 입력',
      duplicate_error: '이메일 주소, 도메인 또는 와일드카드 이메일 주소 패턴이 이미 추가되었습니다',
      invalid_format_error:
        '유효한 이메일 주소(bar@example.com), 도메인(@example.com) 또는 와일드카드 이메일 주소 패턴(foo*@example.com, *@example.com)이어야 합니다',
    },
  },
};

export default Object.freeze(security);
