// 배포 전에 [대괄호] 항목을 채우고 DATAPIPE_EXPERIMENT_ID(pipe.jspsych.org, 저장소: Google Drive)를 입력하세요.
// DATAPIPE_EXPERIMENT_ID가 비어 있으면 '테스트 모드'로 동작합니다(데이터는 저장되지 않고 화면에서 내려받기만 가능).
window.CONFIG = {
  EXPERIMENT_TITLE: "배경음악과 글 읽기 실험",
  RESEARCHER_NAME: "이연재",
  CONTACT_EMAIL: "ellen0307@snu.ac.kr",
  COURSE_LABEL: "실험심리입문 및 실험 기말 과제",
  DATAPIPE_EXPERIMENT_ID: "ZYkUdsWf24IP",

  VERSION: "1.0.2",
  ESTIMATED_MINUTES: "6~7",
  READING_MAX_MS: 180000, // 글 하나당 최대 읽기 시간(3분), 넘으면 자동으로 문제로 넘어감
  READING_MIN_MS: 3000, // '다 읽었습니다' 버튼이 켜지기까지의 시간(실수로 넘기는 것 방지)
  SOUNDCHECK_MAX_ATTEMPTS: 3,
  CALIBRATION_MIN_PLAY_MS: 2000, // 볼륨 조절 소리를 이만큼 들어야 다음으로 진행 가능

  AUDIO: {
    vocal: "audio/track_a.mp3", // 가창 버전(가사 있음)
    inst: "audio/track_b.mp3", // 반주 버전(가사 없음)
    calib: "audio/calib_pink.mp3", // 볼륨 조절용 소리
    beeps: { 2: "audio/beeps_2.mp3", 3: "audio/beeps_3.mp3", 4: "audio/beeps_4.mp3", 5: "audio/beeps_5.mp3" }
  }
};
